---
title: 前向传播
---
# 前向传播

数据从输入层出发，逐层计算，最终得到输出，这个过程叫**前向传播**。本章用 NumPy 搭一个两层神经网络，用来识别手写数字。这也是本关编程挑战的主角。

## 手写数字数据集

scikit-learn 自带的 `digits` 数据集有 1797 张 8×8 的灰度图片，每个像素取值 0~16，标签是 0~9。

```python try
import matplotlib.pyplot as plt
from sklearn.datasets import load_digits

digits = load_digits()
print("图片：", digits.images.shape, "展平后：", digits.data.shape)

fig, axes = plt.subplots(1, 8, figsize=(10, 1.8))
for ax, image, label in zip(axes, digits.images, digits.target):
    ax.imshow(image, cmap="gray_r")
    ax.set_title(str(label))
    ax.axis("off")
plt.show()
```

每张图片展平成 64 个数，作为网络的 64 个输入。

## 网络结构

```
输入层 64        隐藏层 32（ReLU）        输出层 10（Softmax）
  x  ──── W1 (64×32), b1 ────▶  h  ──── W2 (32×10), b2 ────▶  p
```

一次处理一**批**样本 `X`（形状 `(n, 64)`），前向传播只有 4 行：

```
Z1 = X @ W1 + b1        # (n, 32)
H  = relu(Z1)           # (n, 32)
Z2 = H @ W2 + b2        # (n, 10)
P  = softmax(Z2)        # (n, 10)，每行是 10 个数字的概率
```

偏置 `b1` 的形状是 `(32,)`，靠**广播**加到每一行上。

## 初始化参数

权重不能全设为 0，否则同一层的神经元算出来完全一样，梯度也一样，永远“步调一致”，等于只有一个神经元。所以要**随机初始化**。

随机数的大小也有讲究：太大，信号逐层放大会爆炸；太小，信号逐层衰减会消失。配合 ReLU 常用 **He 初始化**：标准差取 `√(2 / 输入数)`。

```python try
import numpy as np


def init_params(n_in, n_hidden, n_out, seed=0):
    rng = np.random.default_rng(seed)
    return {
        "W1": rng.normal(0, np.sqrt(2 / n_in), (n_in, n_hidden)),
        "b1": np.zeros(n_hidden),
        "W2": rng.normal(0, np.sqrt(1 / n_hidden), (n_hidden, n_out)),
        "b2": np.zeros(n_out),
    }


params = init_params(64, 32, 10)
for name, value in params.items():
    print(f"{name}: {value.shape}")
total = sum(v.size for v in params.values())
print("参数总数：", total)          # 64*32 + 32 + 32*10 + 10
```

## 前向传播

```python try
import numpy as np
from sklearn.datasets import load_digits

X, y = load_digits(return_X_y=True)
X = X / 16.0                                  # 像素缩放到 0~1

rng = np.random.default_rng(0)
W1, b1 = rng.normal(0, np.sqrt(2 / 64), (64, 32)), np.zeros(32)
W2, b2 = rng.normal(0, np.sqrt(1 / 32), (32, 10)), np.zeros(10)


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


Z1 = X[:5] @ W1 + b1
H = np.maximum(0, Z1)
P = softmax(H @ W2 + b2)

print("H 的形状：", H.shape, "，其中为 0 的比例：", round(float((H == 0).mean()), 2))
print("P 的形状：", P.shape)
print("第一张图的概率：", P[0].round(3))
print("预测：", P.argmax(axis=1), " 实际：", y[:5])
```

网络还没训练，所以概率差不多是平均分配的，预测基本靠蒙。

## 计算损失

用多分类交叉熵衡量网络有多差：取出每个样本**正确类别的概率**，求 `-ln` 的平均。

```python try
import numpy as np
from sklearn.datasets import load_digits

X, y = load_digits(return_X_y=True)
X = X / 16.0
rng = np.random.default_rng(0)
W1, b1 = rng.normal(0, np.sqrt(2 / 64), (64, 32)), np.zeros(32)
W2, b2 = rng.normal(0, np.sqrt(1 / 32), (32, 10)), np.zeros(10)

H = np.maximum(0, X @ W1 + b1)
Z2 = H @ W2 + b2
P = np.exp(Z2 - Z2.max(axis=1, keepdims=True))
P /= P.sum(axis=1, keepdims=True)

correct = P[np.arange(len(y)), y]           # 花式索引：每行取出正确类别那一列
loss = -np.log(correct).mean()
print(f"随机网络的损失：{loss:.3f}")
print(f"完全瞎猜（每类 0.1）的损失：{-np.log(0.1):.3f}")
print(f"准确率：{(P.argmax(axis=1) == y).mean():.3f}")
```

随机网络的损失接近 `ln 10 ≈ 2.303`，准确率约 10%，和瞎猜差不多。训练的目标，就是把这个损失降到接近 0。

`P[np.arange(n), y]` 这个写法很常用：第 i 行取第 `y[i]` 列，一次取出所有样本正确类别的概率。

## 看看隐藏层“看到”了什么

`W1` 的每一列有 64 个权重，正好可以还原成 8×8 的图片。训练后，这些图片会变成某种“笔画检测器”。下面先看看随机初始化时的样子，训练后的样子在“反向传播”一章揭晓：

```python try
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(0)
W1 = rng.normal(0, np.sqrt(2 / 64), (64, 32))

fig, axes = plt.subplots(2, 8, figsize=(10, 2.8))
for i, ax in enumerate(axes.flat):
    ax.imshow(W1[:, i].reshape(8, 8), cmap="RdBu")
    ax.axis("off")
plt.suptitle("Random W1 columns (before training)")
plt.show()
```

## 小结

- 前向传播：逐层计算 `Z = 输入 @ W + b`，再过激活函数。
- 隐藏层用 ReLU，多分类输出层用 Softmax，损失用交叉熵。
- 权重要随机初始化，ReLU 网络常用 He 初始化。
- 未训练的 10 分类网络，损失约为 `ln 10 ≈ 2.3`。

## 扩展阅读

- [CS231n: Example feed-forward computation](https://cs231n.github.io/neural-networks-1/#example-feed-forward-computation)（英文）：斯坦福课程笔记讲网络怎样分层组织，并用几行矩阵运算演示一次完整的前向传播。
- [CS231n: Weight Initialization](https://cs231n.github.io/neural-networks-2/#weight-initialization)（英文）：讲为什么权重不能全为 0、随机初始化的尺度怎么定，后面还介绍了数据预处理和损失函数。
- [Delving Deep into Rectifiers](https://arxiv.org/abs/1502.01852)（英文）：He 初始化的原始论文，推导了 ReLU 网络为什么要用 √(2/n) 作为初始化的标准差。
- [神经网络：多类别分类](https://developers.google.com/machine-learning/crash-course/neural-networks/multi-class?hl=zh-cn)：Google 速成课程讲多分类输出层怎样用 Softmax 把分数变成各类别的概率。
- [Recognizing hand-written digits](https://scikit-learn.org/stable/auto_examples/classification/plot_digits_classification.html)（英文）：scikit-learn 官方示例，用的正是本章的 8×8 手写数字数据集，可以看看传统模型的表现作对比。
