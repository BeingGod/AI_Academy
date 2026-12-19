---
title: 激活函数
---
# 激活函数

激活函数是神经网络里的“开关”。它决定一个神经元根据加权和 `z` 输出什么。

## 为什么必须是非线性的

如果不用激活函数（或者用线性函数），无论叠多少层，整个网络都等价于**一层**线性变换：

`(X @ W1) @ W2 = X @ (W1 @ W2)`

```python try
import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(5, 3))
W1 = rng.normal(size=(3, 4))
W2 = rng.normal(size=(4, 2))

two_layers = (X @ W1) @ W2
one_layer = X @ (W1 @ W2)          # 合并成一个 3×2 的矩阵
print(np.allclose(two_layers, one_layer))
```

两层线性网络和一层完全一样，叠再多层也学不会 XOR。**非线性激活函数**打破了这种等价，让多层网络真正有意义。

## 常用的激活函数

| 函数 | 公式 | 输出范围 | 常用位置 |
| --- | --- | --- | --- |
| Sigmoid | `1 / (1 + e^(-z))` | (0, 1) | 二分类输出层 |
| Tanh | `(e^z - e^(-z)) / (e^z + e^(-z))` | (-1, 1) | RNN 内部 |
| ReLU | `max(0, z)` | [0, +∞) | 隐藏层的默认选择 |
| Leaky ReLU | `z ≥ 0 时为 z，否则为 0.01z` | (-∞, +∞) | 替代 ReLU |
| Softmax | `e^(zᵢ) / Σ e^(zⱼ)` | (0, 1)，和为 1 | 多分类输出层 |

```python try
import numpy as np
import matplotlib.pyplot as plt

z = np.linspace(-5, 5, 200)
functions = {
    "sigmoid": 1 / (1 + np.exp(-z)),
    "tanh": np.tanh(z),
    "ReLU": np.maximum(0, z),
    "Leaky ReLU": np.where(z >= 0, z, 0.1 * z),
}

fig, axes = plt.subplots(1, 4, figsize=(12, 2.8))
for ax, (name, values) in zip(axes, functions.items()):
    ax.plot(z, values, color="#056de8")
    ax.axhline(0, color="gray", lw=0.5)
    ax.axvline(0, color="gray", lw=0.5)
    ax.set_title(name)
plt.tight_layout()
plt.show()
```

## 导数：反向传播要用

训练时需要激活函数的导数。它们都很好求：

- Sigmoid：`σ'(z) = σ(z) · (1 - σ(z))`
- Tanh：`tanh'(z) = 1 - tanh(z)²`
- ReLU：`z > 0` 时导数为 1，否则为 0

```python try
import numpy as np


def sigmoid(z):
    return 1 / (1 + np.exp(-z))


def check(name, f, df, z):
    h = 1e-5
    numeric = (f(z + h) - f(z - h)) / (2 * h)
    print(f"{name:<8} 公式 {df(z):.6f}   数值 {numeric:.6f}")


z = 0.7
check("sigmoid", sigmoid, lambda z: sigmoid(z) * (1 - sigmoid(z)), z)
check("tanh", np.tanh, lambda z: 1 - np.tanh(z) ** 2, z)
check("ReLU", lambda z: max(0.0, z), lambda z: float(z > 0), z)
```

## 梯度消失：Sigmoid 的问题

Sigmoid 的导数最大只有 0.25，并且 `z` 稍大或稍小时，导数就接近 0。反向传播时，梯度要**逐层相乘**，层数一多，梯度就会越乘越小，靠近输入的层几乎学不动，这叫**梯度消失**。

```python try
import numpy as np


def sigmoid(z):
    return 1 / (1 + np.exp(-z))


print("sigmoid 导数在不同位置：")
for z in [0, 2, 5, 10]:
    print(f"  z = {z:>2}: {sigmoid(z) * (1 - sigmoid(z)):.6f}")

print("每层梯度都乘以 0.25（最好的情况）：")
for layers in [1, 5, 10, 20]:
    print(f"  {layers:>2} 层后剩下 {0.25 ** layers:.2e}")
```

**ReLU** 在 `z > 0` 时导数恒为 1，梯度可以无损地传回去，而且计算极快（只是比较大小）。这是 2010 年代深度网络能够训练成功的关键之一，所以隐藏层默认使用 ReLU。

ReLU 也有缺点：如果某个神经元的 `z` 总是负数，它的输出和梯度永远是 0，再也学不动，叫“神经元死亡”。Leaky ReLU 给负半轴一个小斜率来缓解这个问题。

## 输出层怎么选

输出层的激活函数由**任务**决定：

| 任务 | 输出层 | 损失函数 |
| --- | --- | --- |
| 回归 | 不用激活（直接输出 `z`） | MSE |
| 二分类 | Sigmoid（1 个神经元） | 二分类交叉熵 |
| 多分类 | Softmax（每类 1 个神经元） | 多分类交叉熵 |

```python try
import numpy as np


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


z = np.array([[2.0, 1.0, -1.0],
              [0.0, 0.0, 0.0],
              [10.0, 0.0, 0.0]])
p = softmax(z)
print(p.round(4))
print("每行和：", p.sum(axis=1))
```

## 小结

- 没有非线性激活函数，多层网络等价于一层。
- 隐藏层默认用 ReLU；Sigmoid/Tanh 层数多时容易梯度消失。
- 输出层：回归不用激活，二分类用 Sigmoid，多分类用 Softmax。

## 扩展阅读

- [神经网络：激活函数](https://developers.google.com/machine-learning/crash-course/neural-networks/activation-functions?hl=zh-cn)：Google 速成课程讲 Sigmoid、Tanh、ReLU 的形状和作用，以及非线性为什么必不可少。
- [动手学深度学习：激活函数](https://zh.d2l.ai/chapter_multilayer-perceptrons/mlp.html#sec-activation-functions)：给出 ReLU、Sigmoid、Tanh 的公式、图像和导数，并用代码把曲线画出来。
- [动手学深度学习：数值稳定性与模型初始化](https://zh.d2l.ai/chapter_multilayer-perceptrons/numerical-stability-and-init.html)：讲清梯度消失和梯度爆炸的成因，解释 Sigmoid 为什么在深层网络里容易学不动。
- [Neural Networks and Deep Learning 第 5 章](https://neuralnetworksanddeeplearning.com/chap5.html)（英文）：Nielsen 用实验加推导解释深层网络为什么难训练，把梯度消失问题剖析得很透。
