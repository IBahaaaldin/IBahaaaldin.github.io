"""Trains the small neural network that reads a drawn number, and writes vendor/digits.js.
Run: python3 src/digits.py mnist.npz [seconds]
mnist.npz: https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz"""
import base64, sys, time
from pathlib import Path
import numpy as np

HIDDEN, BATCH = 100, 200
rng = np.random.default_rng(7)
with np.load(sys.argv[1]) as f:
    x, y, tx, ty = f['x_train'] / 255, f['y_train'], f['x_test'] / 255, f['y_test']
x, tx = x.astype('f4'), tx.reshape(-1, 784).astype('f4')
gy, gx = np.mgrid[0:28, 0:28].astype('f4') - 13.5


def vary(img):
    """Turns, slants, stretches, moves and thickens each digit a little, as different hands do."""
    n = len(img)
    a, slant = rng.normal(0, .16, n), rng.normal(0, .15, n)
    sx, sy = rng.uniform(.85, 1.2, (2, n))
    dx, dy = rng.uniform(-1.6, 1.6, (2, n))
    c, s = np.cos(a), np.sin(a)
    m = lambda v: v[:, None, None].astype('f4')
    u = m(c * sx) * gx + m(s + slant) * gy + m(dx) + 13.5
    v = m(-s) * gx + m(c * sy) * gy + m(dy) + 13.5
    u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv, k = u - u0, v - v0, np.arange(n)[:, None, None]
    pad = np.pad(img, ((0, 0), (1, 2), (1, 2)))
    at = lambda p, q: pad[k, np.clip(p + 1, 0, 30), np.clip(q + 1, 0, 30)]
    out = at(v0, u0) * (1 - fu) * (1 - fv) + at(v0, u0 + 1) * fu * (1 - fv) + at(v0 + 1, u0) * (1 - fu) * fv + at(v0 + 1, u0 + 1) * fu * fv
    thick = rng.random(n) < .4
    b = out[thick]
    grown = np.maximum.reduce([b, np.roll(b, 1, 1), np.roll(b, 1, 2), np.roll(b, -1, 2)])
    out[thick] = b + (grown - b) * rng.uniform(.3, 1, (len(b), 1, 1))
    return out.reshape(n, 784).astype('f4')


sizes = [784, HIDDEN, 10]
w = [(rng.normal(0, (2 / a) ** .5, (a, b)).astype('f4'), np.zeros(b, 'f4')) for a, b in zip(sizes, sizes[1:])]
params = [p for pair in w for p in pair]
mean, var = [np.zeros_like(p) for p in params], [np.zeros_like(p) for p in params]
limit, start, step = float(sys.argv[2]) if len(sys.argv) > 2 else 80, time.time(), 0
while (gone := (time.time() - start) / limit) < 1:
    pick = rng.integers(0, len(x), BATCH)
    a0 = vary(x[pick])
    h = a0 @ params[0] + params[1]
    a1 = np.maximum(h, 0)
    o = a1 @ params[2] + params[3]
    p = np.exp(o - o.max(1, keepdims=True))
    p /= p.sum(1, keepdims=True)
    p[np.arange(BATCH), y[pick]] -= 1
    p /= BATCH
    back = (p @ params[2].T) * (h > 0)
    step += 1
    rate = .002 * (1 - gone) + 1e-5
    for i, g in enumerate([a0.T @ back, back.sum(0), a1.T @ p, p.sum(0)]):
        mean[i] += .1 * (g - mean[i])
        var[i] += .001 * (g * g - var[i])
        params[i] -= rate * (mean[i] / (1 - .9 ** step)) / (np.sqrt(var[i] / (1 - .999 ** step)) + 1e-8)

# Each weight becomes one byte. The test below uses those bytes, not the full weights.
scale = [float(np.abs(p).max() / 127) for p in params]
small = [np.round(p / s).astype('i1') for p, s in zip(params, scale)]
q = [b * np.float32(s) for b, s in zip(small, scale)]
right = float(((np.maximum(tx @ q[0] + q[1], 0) @ q[2] + q[3]).argmax(1) == ty).mean())
text = base64.b64encode(b''.join(b.tobytes() for b in small)).decode()
Path(__file__).parent.parent.joinpath('vendor/digits.js').write_text(
    f'// Built by src/digits.py. {right:.1%} right on the 10,000 MNIST test digits.\n'
    f'export const hidden = {HIDDEN};\nexport const scale = {[float(f"{s:.6g}") for s in scale]};\nexport const weights = \'{text}\';\n')
print(step, 'steps', f'{right:.2%}')
