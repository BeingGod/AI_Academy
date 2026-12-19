---
title: 梯度下降
---
# 梯度下降

想象你在大雾中的山上，看不清山谷在哪，只能感觉脚下哪边更陡。最稳妥的办法是：**朝最陡的下坡方向迈一小步，再重新判断，重复多次**。这就是**梯度下降**，几乎所有机器学习模型（包括大模型）都靠它训练。

## 算法只有一行

```
参数 = 参数 - 学习率 × 梯度
```

- **梯度**：告诉我们哪个方向是上坡，减去它就是下坡。
- **学习率**（learning rate，常记作 `lr` 或 `η`）：每一步迈多大。

先用一个简单的函数 `f(x) = (x - 3)²` 试试，它的最小值在 `x = 3`，导数是 `2(x - 3)`：

```python try
x = 0.0          # 随便选一个起点
lr = 0.1         # 学习率

for step in range(1, 21):
    grad = 2 * (x - 3)
    x = x - lr * grad
    if step % 4 == 0:
        print(f"第 {step:>2} 步：x = {x:.4f}，f(x) = {(x - 3) ** 2:.6f}")
```

每一步 `x` 都离 3 更近。注意我们从来没有“解方程”，只是反复地朝下坡走。

## 学习率的影响

学习率太小，走得慢；太大，会在谷底两边来回跳，甚至越跳越远（**发散**）。

```python try
import matplotlib.pyplot as plt


def descend(lr, steps=15, x=0.0):
    history = [x]
    for _ in range(steps):
        x = x - lr * 2 * (x - 3)
        history.append(x)
    return history


plt.figure(figsize=(6, 3.5))
for lr, color in [(0.02, "#9cc6f7"), (0.1, "#056de8"), (0.9, "#f2711c"), (1.05, "#e8453c")]:
    plt.plot(descend(lr), "o-", ms=3, color=color, label=f"lr = {lr}")
plt.axhline(3, color="gray", ls="--")
plt.ylim(-2, 8)
plt.xlabel("step")
plt.ylabel("x")
plt.legend()
plt.show()
```

- `lr = 0.02`：方向对，但太慢。
- `lr = 0.1`：稳稳收敛。
- `lr = 0.9`：在 3 两边来回振荡，最后也能收敛。
- `lr = 1.05`：越跳越远，发散。

实际训练中，学习率是最重要的**超参数**之一（超参数 = 训练前由人设定、不由模型学习的参数）。

## 用梯度下降拟合直线

现在用梯度下降解决一个真正的机器学习问题：给定一些点，找一条直线 `ŷ = w·x + b` 尽量贴近它们。

衡量“贴近”的标准是**均方误差**（MSE）：`L = 平均((ŷ - y)²)`。对 `w` 和 `b` 求偏导（链式法则）：

- `∂L/∂w = 平均(2 · (ŷ - y) · x)`
- `∂L/∂b = 平均(2 · (ŷ - y))`

```python try
import numpy as np

rng = np.random.default_rng(0)
x = rng.uniform(0, 10, 50)
y = 2.5 * x + 4 + rng.normal(0, 1.5, 50)     # 真实关系：w = 2.5, b = 4，再加噪声

w, b, lr = 0.0, 0.0, 0.01
for epoch in range(1, 2001):
    y_hat = w * x + b
    error = y_hat - y
    grad_w = (2 * error * x).mean()
    grad_b = (2 * error).mean()
    w -= lr * grad_w
    b -= lr * grad_b
    if epoch in (1, 10, 100, 500, 2000):
        print(f"第 {epoch:>4} 轮：w = {w:.3f}，b = {b:.3f}，loss = {(error ** 2).mean():.3f}")

print("NumPy 最小二乘：", np.polyfit(x, y, 1).round(3))
```

梯度下降学到的 `w`、`b` 和 NumPy 直接求出的最优解几乎一样。把每一轮的损失画出来，就是训练时最常看的**损失曲线**：

```python try
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(0)
x = rng.uniform(0, 10, 50)
y = 2.5 * x + 4 + rng.normal(0, 1.5, 50)

w, b, lr = 0.0, 0.0, 0.01
losses = []
for epoch in range(300):
    error = w * x + b - y
    losses.append((error ** 2).mean())
    w -= lr * (2 * error * x).mean()
    b -= lr * (2 * error).mean()

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9, 3.5))
ax1.plot(losses)
ax1.set_yscale("log")
ax1.set_title("Loss curve")
ax1.set_xlabel("epoch")
ax2.scatter(x, y, s=12, alpha=0.7)
xs = np.array([0, 10])
ax2.plot(xs, w * xs + b, color="#e8453c", label=f"y = {w:.2f}x + {b:.2f}")
ax2.legend()
ax2.set_title("Fitted line")
plt.tight_layout()
plt.show()
```

## 批量、随机与小批量

上面每一轮都用**全部**数据算梯度，叫批量梯度下降。数据有上百万条时这太慢了，于是有了：

| 方法 | 每步用多少数据 | 特点 |
| --- | --- | --- |
| 批量梯度下降 | 全部 | 稳定，但每步很慢 |
| 随机梯度下降（SGD） | 1 条 | 每步很快，但路线抖动大 |
| 小批量梯度下降 | 一小批（如 32 条） | 兼顾速度和稳定，深度学习的默认做法 |

```python try
import numpy as np

rng = np.random.default_rng(0)
x = rng.uniform(0, 10, 1000)
y = 2.5 * x + 4 + rng.normal(0, 1.5, 1000)

w, b, lr, batch = 0.0, 0.0, 0.01, 32
for epoch in range(30):
    order = rng.permutation(len(x))           # 每一轮打乱顺序
    for start in range(0, len(x), batch):
        idx = order[start:start + batch]
        error = w * x[idx] + b - y[idx]
        w -= lr * (2 * error * x[idx]).mean()
        b -= lr * (2 * error).mean()
print(f"小批量梯度下降：w = {w:.3f}，b = {b:.3f}")
```

## 小结

- 梯度下降：`参数 = 参数 - 学习率 × 梯度`，反复迭代。
- 学习率太小收敛慢，太大会振荡或发散。
- 拟合直线时，MSE 对 `w`、`b` 的偏导可以用链式法则求出。
- 实践中常用小批量梯度下降，并通过损失曲线观察训练过程。

## 扩展阅读

- [线性回归：梯度下降](https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent?hl=zh-cn)：Google 机器学习速成课程，配图讲梯度下降拟合直线的过程，以及怎么看损失曲线判断收敛。
- [线性回归：超参数](https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters?hl=zh-cn)：讲学习率太大、太小分别会怎样，以及批量大小、小批量 SGD 的取舍。
- [Gradient descent, how neural networks learn](https://www.3blue1brown.com/lessons/gradient-descent)（英文）：3Blue1Brown 用动画讲神经网络如何沿着梯度一步步“下山”，直观又好懂。
- [动手学深度学习：小批量随机梯度下降](https://zh.d2l.ai/chapter_optimization/sgd.html#sec-minibatch-sgd)：中文讲解随机梯度下降和小批量的原理，以及批量大小如何影响噪声和速度。
- [An overview of gradient descent optimization algorithms](https://arxiv.org/abs/1609.04747)（英文）：经典综述论文，梳理 SGD、Momentum、Adam 等优化器，想知道梯度下降的进阶版本可以读。
