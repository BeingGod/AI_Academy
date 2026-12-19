---
title: 导数与梯度
---
# 导数与梯度

训练模型，就是不断调整参数让误差变小。要知道“往哪个方向调”，就需要**导数**和**梯度**。

## 导数：变化的快慢

函数 `f(x)` 在某一点的**导数**，表示 `x` 增加一点点时，`f(x)` 变化得有多快，也就是曲线在这一点的**切线斜率**。

我们可以直接用定义“数值地”算导数：`f'(x) ≈ (f(x + h) - f(x - h)) / (2h)`，其中 `h` 是一个很小的数。

```python try
def f(x):
    return x ** 2


def derivative(func, x, h=1e-5):
    return (func(x + h) - func(x - h)) / (2 * h)


for x in [-2, 0, 1, 3]:
    print(f"x = {x:>2}，数值导数 ≈ {derivative(f, x):.4f}，公式 2x = {2 * x}")
```

`x²` 的导数是 `2x`：在 `x = 3` 处斜率是 6（陡峭上升），在 `x = 0` 处斜率是 0（谷底），在 `x = -2` 处斜率是 -4（下降）。

```python try
import numpy as np
import matplotlib.pyplot as plt

x = np.linspace(-3, 3, 100)
plt.figure(figsize=(5, 3.5))
plt.plot(x, x ** 2, label="f(x) = x^2")
for x0 in [-2, 1]:
    slope = 2 * x0
    xs = np.linspace(x0 - 1, x0 + 1, 10)
    plt.plot(xs, x0 ** 2 + slope * (xs - x0), "--", label=f"tangent at x={x0}, slope={slope}")
plt.ylim(-1, 9)
plt.legend()
plt.grid(alpha=0.3)
plt.show()
```

**导数的符号告诉我们方向**：导数为正，说明往右走函数变大，要变小就往左走；导数为负则反过来。

## 常用求导规则

| 函数 | 导数 |
| --- | --- |
| 常数 `c` | `0` |
| `x^n` | `n·x^(n-1)` |
| `e^x` | `e^x` |
| `ln x` | `1/x` |
| `a·f(x) + g(x)` | `a·f'(x) + g'(x)` |

**链式法则**：如果 `y = f(g(x))`，那么 `y' = f'(g(x)) · g'(x)`，即“外层导数 × 内层导数”。比如 `(3x + 1)²` 的导数是 `2(3x + 1) · 3`。神经网络的反向传播，就是链式法则一层一层地用下去。

```python try
def f(x):
    return (3 * x + 1) ** 2


x, h = 2.0, 1e-5
numeric = (f(x + h) - f(x - h)) / (2 * h)
by_rule = 2 * (3 * x + 1) * 3
print("数值导数：", round(numeric, 4))
print("链式法则：", by_rule)
```

## 偏导数与梯度

模型往往有很多参数。对多元函数，固定其他变量、只对其中一个求导，叫**偏导数**。把所有偏导数排成一个向量，就是**梯度**，记作 `∇f`。

例如 `f(w, b) = w² + 3b²`：

- 对 `w` 的偏导数是 `2w`
- 对 `b` 的偏导数是 `6b`
- 梯度 `∇f = [2w, 6b]`

```python try
import numpy as np


def f(p):
    w, b = p
    return w ** 2 + 3 * b ** 2


def numeric_grad(func, p, h=1e-5):
    grad = np.zeros_like(p)
    for i in range(len(p)):
        step = np.zeros_like(p)
        step[i] = h
        grad[i] = (func(p + step) - func(p - step)) / (2 * h)
    return grad


p = np.array([1.0, 2.0])
print("数值梯度：", numeric_grad(f, p).round(4))
print("公式梯度：", np.array([2 * p[0], 6 * p[1]]))
```

上面的 `numeric_grad` 叫**数值梯度**。真正训练时用公式算梯度（快得多），但常用数值梯度来**检查**公式写得对不对，这叫“梯度检验”。

## 梯度指向上坡最陡的方向

梯度有一个关键性质：**梯度方向是函数值上升最快的方向，负梯度方向就是下降最快的方向**。下图中，等高线越靠中心函数值越小，箭头是各点的负梯度，全部指向谷底：

```python try
import numpy as np
import matplotlib.pyplot as plt

w, b = np.meshgrid(np.linspace(-3, 3, 100), np.linspace(-2, 2, 100))
z = w ** 2 + 3 * b ** 2

gw, gb = np.meshgrid(np.linspace(-2.5, 2.5, 7), np.linspace(-1.6, 1.6, 7))
plt.figure(figsize=(6, 4))
plt.contour(w, b, z, levels=12, cmap="Blues")
plt.quiver(gw, gb, -2 * gw, -6 * gb, color="#e8453c", alpha=0.7)
plt.xlabel("w")
plt.ylabel("b")
plt.title("Negative gradient points downhill")
plt.show()
```

所以要让损失变小，只要**沿着负梯度方向走一小步**，反复进行。这就是下一章的梯度下降。

## 小结

- 导数是切线斜率，符号表示函数增减的方向。
- 链式法则：外层导数 × 内层导数，是反向传播的基础。
- 梯度是所有偏导数组成的向量，指向函数上升最快的方向。
- 数值梯度可以用来检验公式梯度是否正确。

## 扩展阅读

- [动手学深度学习：微积分](https://zh.d2l.ai/chapter_preliminaries/calculus.html)：从导数的极限定义讲到偏导数、梯度和链式法则，还提到有限差分的精度问题，和本章完全对应。
- [The paradox of the derivative](https://www.3blue1brown.com/lessons/derivatives)（英文）：3Blue1Brown《微积分的本质》，用动画讲“瞬时变化率”到底是什么意思。
- [Visualizing the chain rule and product rule](https://www.3blue1brown.com/lessons/chain-rule-and-product-rule)（英文）：用图形直观解释链式法则和乘积法则，为后面学反向传播打基础。
- [CS231n：Computing the gradient](https://cs231n.github.io/optimization-1/#computing-the-gradient)（英文）：斯坦福课程笔记，对比数值梯度和解析梯度，说明为什么要用数值梯度做检查。
