---
title: 手写梯度下降拟合直线
timeout: 60
---
不借助任何现成的拟合函数，用梯度下降找到一条直线 `ŷ = w·x + b`，让它尽量贴近给定的数据点。

请实现函数 `gradient_descent(x, y, lr, epochs)`：

- `x`、`y` 是长度相同的一维 NumPy 数组；
- 参数 `w`、`b` 都**从 0 开始**；
- 每一轮（epoch）先用**当前**参数计算全部样本的预测和均方误差 `loss = 平均((ŷ - y)²)`，把它记到列表 `losses` 里，再用全部样本的梯度更新一次参数：
  - `∂L/∂w = 平均(2 · (ŷ - y) · x)`
  - `∂L/∂b = 平均(2 · (ŷ - y))`
  - `w = w - lr · ∂L/∂w`，`b = b - lr · ∂L/∂b`
- 共进行 `epochs` 轮，返回 `(w, b, losses)`，其中 `losses` 的长度等于 `epochs`。

测试会检查：只训练 1 轮时参数是否正好更新了一步；训练足够多轮后，结果是否接近最优解；损失是否一路下降。测试还会换一份数据，所以不要写死答案。

提示：用 NumPy 的向量化运算（`y_hat = w * x + b`、`.mean()`），不需要对样本写循环。

```python starter
import numpy as np

rng = np.random.default_rng(7)
x = rng.uniform(0, 5, 40)
y = 3.0 * x - 2.0 + rng.normal(0, 0.5, 40)


def gradient_descent(x, y, lr, epochs):
    w, b = 0.0, 0.0
    losses = []
    # 在这里写代码：循环 epochs 轮，每轮记录损失并更新 w、b
    return w, b, losses


w, b, losses = gradient_descent(x, y, lr=0.05, epochs=500)
print(f"w = {w:.3f}, b = {b:.3f}")
if losses:
    print(f"第一轮损失 {losses[0]:.3f}，最后一轮损失 {losses[-1]:.3f}")
```

```python test
import numpy as _np

_w, _b, _l = gradient_descent(_np.array([1.0, 2.0, 3.0]), _np.array([2.0, 4.0, 6.0]), 0.1, 1)
assert len(_l) == 1, f"训练 1 轮时 losses 应有 1 个元素，实际有 {len(_l)} 个"
assert abs(float(_l[0]) - 56 / 3) < 1e-6, f"第一轮损失应按初始参数 w=b=0 计算，应为 18.667，实际是 {float(_l[0]):.4f}"
assert abs(float(_w) - 1.866667) < 1e-4 and abs(float(_b) - 0.8) < 1e-4, \
    f"训练 1 轮后应为 w=1.8667、b=0.8，实际是 w={float(_w):.4f}、b={float(_b):.4f}，请检查梯度公式"

_w, _b, _l = gradient_descent(x, y, 0.05, 500)
_best_w, _best_b = _np.polyfit(x, y, 1)
assert len(_l) == 500, f"losses 的长度应等于轮数 500，实际是 {len(_l)}"
assert abs(float(_w) - _best_w) < 0.02 and abs(float(_b) - _best_b) < 0.05, \
    f"训练 500 轮后应接近 w={_best_w:.3f}、b={_best_b:.3f}，实际是 w={float(_w):.3f}、b={float(_b):.3f}"
assert all(_l[i + 1] <= _l[i] + 1e-12 for i in range(len(_l) - 1)), "学习率合适时，损失应该一路下降"

_rng = _np.random.default_rng(123)
_x2 = _rng.uniform(-3, 3, 60)
_y2 = -1.5 * _x2 + 6 + _rng.normal(0, 0.3, 60)
_w2, _b2, _l2 = gradient_descent(_x2, _y2, 0.1, 300)
_bw2, _bb2 = _np.polyfit(_x2, _y2, 1)
assert abs(float(_w2) - _bw2) < 0.01 and abs(float(_b2) - _bb2) < 0.01, \
    f"换一份数据后应接近 w={_bw2:.3f}、b={_bb2:.3f}，实际是 w={float(_w2):.3f}、b={float(_b2):.3f}，请不要写死答案"
print("✓ 全部测试通过")
```

```python solution
import numpy as np

rng = np.random.default_rng(7)
x = rng.uniform(0, 5, 40)
y = 3.0 * x - 2.0 + rng.normal(0, 0.5, 40)


def gradient_descent(x, y, lr, epochs):
    w, b = 0.0, 0.0
    losses = []
    for _ in range(epochs):
        y_hat = w * x + b
        error = y_hat - y
        losses.append(float((error ** 2).mean()))
        grad_w = (2 * error * x).mean()
        grad_b = (2 * error).mean()
        w -= lr * grad_w
        b -= lr * grad_b
    return w, b, losses


w, b, losses = gradient_descent(x, y, lr=0.05, epochs=500)
print(f"w = {w:.3f}, b = {b:.3f}")
if losses:
    print(f"第一轮损失 {losses[0]:.3f}，最后一轮损失 {losses[-1]:.3f}")
```
