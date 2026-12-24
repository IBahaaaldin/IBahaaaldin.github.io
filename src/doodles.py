"""Trains the small neural network that names a drawing, and writes vendor/doodles.js.
Run: python3 src/doodles.py <folder> [seconds]
The folder holds one <name>.npy per drawing in NAMES, from Google's Quick, Draw! data (CC BY 4.0):
https://storage.googleapis.com/quickdraw_dataset/full/numpy_bitmap/<name>.npy (the first 8 MB is enough).
Needs: pip install jax"""
import base64, sys, time
from pathlib import Path
import jax, jax.numpy as jnp, numpy as np

NAMES = ['cat', 'dog', 'rabbit', 'fish', 'bird', 'butterfly', 'snail', 'octopus', 'camel', 'house', 'palm tree', 'tree', 'flower', 'cactus', 'mushroom', 'sun', 'moon', 'star', 'cloud', 'rainbow', 'lightning', 'car', 'bicycle', 'airplane', 'sailboat', 'umbrella', 'cup', 'pizza', 'ice cream', 'apple', 'banana', 'key', 'eyeglasses', 'clock', 'smiley face', 'hand', 't-shirt', 'guitar', 'light bulb', 'crown', 'snowman', 'envelope', 'hamburger', 'sword', 'squiggle']
EACH, TEST, BATCH, SIZES = 10000, 500, 256, (24, 48, 96)
folder, limit = Path(sys.argv[1]), float(sys.argv[2]) if len(sys.argv) > 2 else 400
rng = np.random.default_rng(3)


def scribbles(n):
    """Dense scribbling, so that the network has seen it and does not call it a cat."""
    t = np.linspace(0, 1, 420)
    out = np.zeros((n, 28, 28), 'f4')
    for i in range(n):
        turns, wide = rng.uniform(3, 14), rng.uniform(.5, 1)
        x = np.sin(2 * np.pi * (turns * t + rng.random())) * wide + np.interp(t, np.linspace(0, 1, 9), rng.normal(0, .5, 9))
        y = np.interp(t, np.linspace(0, 1, 12), rng.normal(0, .45, 12)) + t * rng.uniform(-1.5, 1.5) + np.cos(2 * np.pi * turns * t) * rng.uniform(0, .6)
        a = rng.uniform(0, np.pi)
        p = np.stack([x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)])
        p -= p.min(1, keepdims=True)
        p = p / p.max() * 23
        p += (27 - p.max(1, keepdims=True)) / 2
        for dx in (-.4, .4):
            for dy in (-.4, .4):
                out[i, np.clip(np.round(p[1] + dy), 0, 27).astype(int), np.clip(np.round(p[0] + dx), 0, 27).astype(int)] += .4
    return (np.clip(out, 0, 1) * 255).astype('u1')


def load(name):
    raw = np.fromfile(folder / f'{name}.npy', 'u1')
    start = 10 + int.from_bytes(raw[8:10].tobytes(), 'little')
    a = raw[start:start + (len(raw) - start) // 784 * 784].reshape(-1, 28, 28)[:EACH + TEST]
    if name == 'squiggle':
        a = np.concatenate([a[:EACH // 2], scribbles(EACH // 2), a[-TEST // 2:], scribbles(TEST // 2)])
    return a[:EACH], a[-TEST:]


data = [load(n) for n in NAMES]
x, tx = (np.concatenate([d[i] for d in data])[..., None] for i in (0, 1))
y, ty = np.repeat(np.arange(len(NAMES)), EACH), np.repeat(np.arange(len(NAMES)), TEST)


def net(p, a, drop=None):
    for i in range(3):
        a = jax.lax.conv_general_dilated(a, p[2 * i], (1, 1), 'SAME', dimension_numbers=('NHWC', 'HWIO', 'NHWC')) + p[2 * i + 1]
        a = jax.lax.reduce_window(jax.nn.relu(a), -jnp.inf, jax.lax.max, (1, 2, 2, 1), (1, 2, 2, 1), 'VALID')
    a = a.reshape(len(a), -1)
    if drop is not None:
        a = a * jax.random.bernoulli(drop, .8, a.shape) / .8
    return a @ p[6] + p[7]


def vary(key, a):
    """Mirrors, turns, stretches, moves, thickens and half finishes each drawing."""
    n, k = len(a), jax.random.split(key, 6)
    ang, sl = jax.random.normal(k[0], (2, n)) * jnp.array([[.13], [.1]])
    s = jax.random.uniform(k[1], (2, n), minval=.88, maxval=1.2)
    d = jax.random.uniform(k[2], (2, n), minval=-1.5, maxval=1.5)
    g = jnp.mgrid[0:28, 0:28] - 13.5
    flip = jnp.where(jax.random.bernoulli(k[3], .5, (n,)), 1., -1.)
    def one(img, an, sl, s, d, f):
        u = f * s[0] * (jnp.cos(an) * g[1] + (jnp.sin(an) + sl) * g[0]) + d[0] + 13.5
        v = s[1] * (-jnp.sin(an) * g[1] + jnp.cos(an) * g[0]) + d[1] + 13.5
        return jax.scipy.ndimage.map_coordinates(img, [v, u], 1)
    a = jax.vmap(one)(a[..., 0], ang, sl, s.T, d.T, flip)[..., None]
    fat = jax.lax.reduce_window(a, 0., jax.lax.max, (1, 2, 2, 1), (1, 1, 1, 1), 'SAME')
    return a + (fat - a) * jax.random.uniform(k[4], (n, 1, 1, 1), minval=-.6, maxval=.7).clip(0)


def loss(p, a, b, key):
    o = jax.nn.log_softmax(net(p, a, key))
    return -(.93 * o[jnp.arange(len(b)), b] + .07 * o.mean(1)).mean()


@jax.jit
def step(p, m, v, i, rate, a, b, key):
    k1, k2 = jax.random.split(key)
    g = jax.grad(loss)(p, vary(k1, a.astype('f4') / 255), b, k2)
    m = [.9 * q + .1 * r for q, r in zip(m, g)]
    v = [.999 * q + .001 * r * r for q, r in zip(v, g)]
    p = [q - rate * (r / (1 - .9 ** i)) / (jnp.sqrt(s / (1 - .999 ** i)) + 1e-8) for q, r, s in zip(p, m, v)]
    return p, m, v


p, last = [], 1
for s in SIZES:
    p += [jnp.array(rng.normal(0, (2 / (9 * last)) ** .5, (3, 3, last, s)), 'f4'), jnp.zeros(s)]
    last = s
p += [jnp.array(rng.normal(0, .02, (9 * last, len(NAMES))), 'f4'), jnp.zeros(len(NAMES))]
m = v = [jnp.zeros_like(q) for q in p]
key, start, i = jax.random.PRNGKey(0), time.time(), 0
while (gone := (time.time() - start) / limit) < 1:
    i += 1
    pick = rng.integers(0, len(x), BATCH)
    p, m, v = step(p, m, v, i, .003 * min(1, i / 200) * (1 + np.cos(np.pi * gone)) / 2 + 1e-5, x[pick], y[pick], jax.random.fold_in(key, i))
    if i % 400 == 0:
        print(i, round(time.time() - start), f'{np.mean([(np.asarray(net(p, tx[j::20].astype("f4") / 255)).argmax(1) == ty[j::20]).mean() for j in (0, 7)]):.1%}', flush=True)

# Each weight becomes one byte. The test uses those bytes, not the full weights.
scale = [float(jnp.abs(q).max() / 127) for q in p]
small = [np.round(np.asarray(q) / s).astype('i1') for q, s in zip(p, scale)]
q = [jnp.array(b * np.float32(s)) for b, s in zip(small, scale)]
hit = np.concatenate([np.asarray(net(q, tx[j:j + 1000].astype('f4') / 255)).argmax(1) for j in range(0, len(tx), 1000)]) == ty
print(f'{hit.mean():.2%}', {n: round(float(hit[ty == k].mean()), 2) for k, n in enumerate(NAMES)})
Path(__file__).parent.parent.joinpath('vendor/doodles.js').write_text(
    f"// Built by src/doodles.py from Google's Quick, Draw! drawings (CC BY 4.0).\n// {hit.mean():.1%} right on {len(ty):,} drawings it was not trained on.\n"
    f'export const names = {NAMES};\nexport const sizes = {list(SIZES)};\nexport const scale = {[float(f"{s:.6g}") for s in scale]};\n'
    f"export const weights = '{base64.b64encode(b''.join(b.tobytes() for b in small)).decode()}';\n"
    # The drawings that "Draw one for me" plays, chosen from the same data.
    f"export const samples = {Path(__file__).with_name('doodles-samples.json').read_text().strip()};\n")
