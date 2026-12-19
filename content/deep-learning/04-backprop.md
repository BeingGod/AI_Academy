---
title: 反向传播
---
# 反向传播

训练神经网络需要每个参数的梯度。网络有成千上万个参数，逐个用数值方法求梯度太慢了。**反向传播**（Backpropagation）利用链式法则，从输出层往回推，**一次**就能算出所有梯度。它是整个深度学习的基石。

## 从一个小例子开始

考虑只有一个参数的计算：`ŷ = w·x + b`，`L = (ŷ - y)²`。把它拆成一步一步的**计算图**：

```
x, w ──▶ u = w·x ──▶ ŷ = u + b ──▶ e = ŷ - y ──▶ L = e²
```

反向传播从 `L` 出发往回走，每一步只需要知道**本步的局部导数**，再乘上从后面传回来的梯度：

```python try
x, y = 2.0, 7.0
w, b = 1.5, 0.5

# 前向：记下中间结果
u = w * x
y_hat = u + b
e = y_hat - y
L = e ** 2
print("前向：u =", u, " ŷ =", y_hat, " e =", e, " L =", L)

# 反向：从 L 开始，逐步乘上局部导数
dL_de = 2 * e              # L = e²
dL_dyhat = dL_de * 1       # e = ŷ - y
dL_du = dL_dyhat * 1       # ŷ = u + b
dL_db = dL_dyhat * 1
dL_dw = dL_du * x          # u = w·x
print("反向：dL/dw =", dL_dw, " dL/db =", dL_db)

# 用数值梯度核对
h = 1e-6
print("数值：dL/dw ≈", round((((w + h) * x + b - y) ** 2 - ((w - h) * x + b - y) ** 2) / (2 * h), 6))
```

这就是反向传播的全部思想：**前向时保存中间结果，反向时把局部导数一路乘回来**。

## 全连接层的反向传播

对于一层 `Z = A @ W + b`（`A` 是这一层的输入，形状 `(n, 输入数)`），假设已经知道损失对 `Z` 的梯度 `dZ`（形状和 `Z` 相同），那么：

```
dW = A.T @ dZ          # 形状和 W 相同
db = dZ.sum(axis=0)    # 形状和 b 相同
dA = dZ @ W.T          # 形状和 A 相同，继续往前一层传
```

记不住没关系，**用形状推**：`dW` 必须和 `W` 同形，`(输入数, n) @ (n, 输出数)` 正好得到 `(输入数, 输出数)`。

```python try
import numpy as np

rng = np.random.default_rng(0)
A = rng.normal(size=(4, 3))        # 4 个样本，3 个输入
W = rng.normal(size=(3, 2))        # 2 个输出
b = np.zeros(2)
dZ = rng.normal(size=(4, 2))       # 假设从后面传回来的梯度

dW = A.T @ dZ
db = dZ.sum(axis=0)
dA = dZ @ W.T
print("W", W.shape, "→ dW", dW.shape)
print("b", b.shape, "→ db", db.shape)
print("A", A.shape, "→ dA", dA.shape)
```

## 激活函数的反向传播

激活层 `A = f(Z)` 是逐元素的，所以梯度也是逐元素相乘：`dZ = dA * f'(Z)`。

- Sigmoid：`dZ = dA * A * (1 - A)`
- Tanh：`dZ = dA * (1 - A²)`
- ReLU：`dZ = dA * (Z > 0)`，即 `Z ≤ 0` 的位置梯度清零

## 输出层的捷径

Sigmoid + 二分类交叉熵、Softmax + 多分类交叉熵，这两对组合求导后，结果都异常简洁：

```
dZ = (P - Y) / n
```

其中 `P` 是预测概率，`Y` 是真实标签（多分类时是**独热编码**，正确类别为 1，其余为 0），`n` 是样本数（因为损失取了平均）。这也是它们总是成对出现的原因。

```python try
import numpy as np


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


def loss(Z, y):
    P = softmax(Z)
    return -np.log(P[np.arange(len(y)), y]).mean()


rng = np.random.default_rng(1)
Z = rng.normal(size=(3, 4))
y = np.array([0, 3, 1])

Y = np.eye(4)[y]                       # 独热编码
formula = (softmax(Z) - Y) / len(y)

numeric = np.zeros_like(Z)
h = 1e-6
for i in range(Z.shape[0]):
    for j in range(Z.shape[1]):
        Zp, Zm = Z.copy(), Z.copy()
        Zp[i, j] += h
        Zm[i, j] -= h
        numeric[i, j] = (loss(Zp, y) - loss(Zm, y)) / (2 * h)

print("独热编码：\n", Y)
print("公式与数值梯度的最大差距：", np.abs(formula - numeric).max())
```

## 完整示例：两层网络解决月牙形分类

把上面的零件拼起来，训练一个 `2 → 16（tanh）→ 1（sigmoid）` 的网络，分开两个交错的“月牙”。这是逻辑回归（一条直线）做不到的。

```python try
import numpy as np
from sklearn.datasets import make_moons

X, y = make_moons(n_samples=300, noise=0.15, random_state=0)
y = y.reshape(-1, 1)
n = len(X)

rng = np.random.default_rng(0)
W1, b1 = rng.normal(0, 1, (2, 16)), np.zeros(16)
W2, b2 = rng.normal(0, 0.25, (16, 1)), np.zeros(1)
lr = 1.0

for epoch in range(3001):
    # 前向
    A1 = np.tanh(X @ W1 + b1)
    P = 1 / (1 + np.exp(-(A1 @ W2 + b2)))
    # 反向
    dZ2 = (P - y) / n
    dW2, db2 = A1.T @ dZ2, dZ2.sum(axis=0)
    dA1 = dZ2 @ W2.T
    dZ1 = dA1 * (1 - A1 ** 2)
    dW1, db1 = X.T @ dZ1, dZ1.sum(axis=0)
    # 梯度下降
    W1 -= lr * dW1
    b1 -= lr * db1
    W2 -= lr * dW2
    b2 -= lr * db2
    if epoch % 500 == 0:
        loss = -np.mean(y * np.log(P) + (1 - y) * np.log(1 - P))
        print(f"第 {epoch:>4} 轮：loss = {loss:.4f}，准确率 = {((P > 0.5) == y).mean():.3f}")
```

再把学到的决策边界画出来，它已经不再是一条直线：

```python try
import numpy as np
import matplotlib.pyplot as plt
from sklearn.datasets import make_moons

X, y = make_moons(n_samples=300, noise=0.15, random_state=0)
Y = y.reshape(-1, 1)
rng = np.random.default_rng(0)
W1, b1 = rng.normal(0, 1, (2, 16)), np.zeros(16)
W2, b2 = rng.normal(0, 0.25, (16, 1)), np.zeros(1)


def forward(X):
    A1 = np.tanh(X @ W1 + b1)
    return A1, 1 / (1 + np.exp(-(A1 @ W2 + b2)))


for _ in range(3000):
    A1, P = forward(X)
    dZ2 = (P - Y) / len(X)
    dZ1 = (dZ2 @ W2.T) * (1 - A1 ** 2)
    W2 -= A1.T @ dZ2
    b2 -= dZ2.sum(axis=0)
    W1 -= X.T @ dZ1
    b1 -= dZ1.sum(axis=0)

xx, yy = np.meshgrid(np.linspace(-1.5, 2.5, 200), np.linspace(-1, 1.5, 200))
_, grid = forward(np.c_[xx.ravel(), yy.ravel()])
plt.figure(figsize=(5.5, 3.8))
plt.contourf(xx, yy, grid.reshape(xx.shape), levels=20, cmap="RdBu_r", alpha=0.6)
plt.scatter(X[:, 0], X[:, 1], c=y, cmap="RdBu_r", edgecolor="white", s=16)
plt.title("2-layer network on moons")
plt.show()
```

## 梯度检验

手写反向传播很容易写错，而且写错了程序也不会报错，只是训练效果变差。所以写完后一定要用**数值梯度**核对一下：对每个参数加减一个很小的数，看损失的变化，和反向传播算出的梯度比较。两者的相对误差应该小于 `1e-6` 左右。本关的编程挑战就会这样检查你的代码。

## 训练后的隐藏层

上一章展示了随机初始化的 `W1`。下面用 scikit-learn 的 `MLPClassifier` 训练同样结构的网络（64 → 32 → 10，加一点 L2 正则化让图案更清晰），把训练前后的 `W1` 放在一起比较：

```python try
import warnings
import numpy as np
import matplotlib.pyplot as plt
from sklearn.datasets import load_digits
from sklearn.neural_network import MLPClassifier

warnings.filterwarnings("ignore")            # 忽略“未收敛”提示
X, y = load_digits(return_X_y=True)
mlp = MLPClassifier(hidden_layer_sizes=(32,), alpha=1.0, max_iter=150, random_state=0).fit(X / 16.0, y)
print("训练集准确率：", round(mlp.score(X / 16.0, y), 3))

before = np.random.default_rng(0).normal(0, np.sqrt(2 / 64), (64, 32))
after = mlp.coefs_[0]
fig, axes = plt.subplots(2, 8, figsize=(10, 3))
for row, (name, W1) in enumerate([("before", before), ("after", after)]):
    for i in range(8):
        lim = np.abs(W1[:, i]).max()
        axes[row, i].imshow(W1[:, i].reshape(8, 8), cmap="RdBu", vmin=-lim, vmax=lim)
        axes[row, i].axis("off")
    axes[row, 0].set_title(name, loc="left", fontsize=9)
plt.show()
```

上排是随机初始化，只是杂乱的噪声。下排是训练后：图片四周（数字从不出现的位置）的权重衰减到接近 0，中间出现成块的蓝色（正权重）和红色（负权重）区域。也就是说，每个隐藏神经元都在寻找某种笔画组合：蓝色区域有笔画时被激活，红色区域有笔画时被抑制。没有人告诉网络要找什么特征，它是自己从数据中学出来的，这正是深度学习强大的地方。

## 小结

- 反向传播：前向保存中间结果，反向用链式法则把梯度一层层传回去。
- 全连接层：`dW = A.T @ dZ`，`db = dZ.sum(0)`，`dA = dZ @ W.T`；用形状核对。
- ReLU 反向：`Z ≤ 0` 处梯度清零；Softmax + 交叉熵：`dZ = (P - Y) / n`。
- 手写梯度后，用数值梯度检验。

## 扩展阅读

- [动手学深度学习：反向传播](https://zh.d2l.ai/chapter_multilayer-perceptrons/backprop.html)：用计算图推导多层感知机的反向传播，还有手算示例和小批量上的梯度验证。
- [Backpropagation, intuitively](https://www.3blue1brown.com/lessons/backpropagation/)（英文）：3Blue1Brown 的动画，从“每个样本希望权重怎样变”的角度讲反向传播的直觉。
- [Backpropagation calculus](https://www.3blue1brown.com/lessons/backpropagation-calculus/)（英文）：上一篇的续集，用链式法则把直觉变成公式，适合对照本章的局部导数推导。
- [CS231n: Gradients for vectorized operations](https://cs231n.github.io/optimization-2/#gradients-for-vectorized-operations)（英文）：斯坦福课程笔记，用计算图讲反向传播，这一节专门教你用矩阵形状推出 dW 和 dX。
- [Calculus on Computational Graphs: Backpropagation](https://colah.github.io/posts/2015-08-Backprop/)（英文）：Chris Olah 的经典博客，解释反向传播为什么比逐个参数求导快得多。
