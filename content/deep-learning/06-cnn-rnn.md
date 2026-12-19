---
title: CNN 与 RNN
---
# CNN 与 RNN

前面的网络叫**全连接网络**：每个神经元连接上一层的所有输入。它把图片展平成一长串数字，丢掉了“哪些像素彼此相邻”的信息；也只能处理固定长度的输入，没法处理一句长短不一的话。针对这两类数据，有两种经典结构：处理图像的 **CNN** 和处理序列的 **RNN**。

## 卷积：用小窗口扫描图片

**卷积神经网络**（CNN）的核心是**卷积**：用一个小的权重矩阵（**卷积核**，比如 3×3）在图片上滑动，每到一个位置，就把窗口内的像素和卷积核对应相乘再求和。

```python try
import numpy as np


def conv2d(image, kernel):
    kh, kw = kernel.shape
    out = np.zeros((image.shape[0] - kh + 1, image.shape[1] - kw + 1))
    for i in range(out.shape[0]):
        for j in range(out.shape[1]):
            out[i, j] = (image[i:i + kh, j:j + kw] * kernel).sum()
    return out


image = np.array([[0, 0, 0, 9, 9, 9],
                  [0, 0, 0, 9, 9, 9],
                  [0, 0, 0, 9, 9, 9],
                  [0, 0, 0, 9, 9, 9]], dtype=float)
vertical_edge = np.array([[-1, 0, 1],
                          [-1, 0, 1],
                          [-1, 0, 1]], dtype=float)
print(conv2d(image, vertical_edge))
```

输出只在明暗交界处有大的数值。这个卷积核是一个**竖直边缘检测器**。换不同的卷积核，就能检测不同的特征：

```python try
import numpy as np
import matplotlib.pyplot as plt
from sklearn.datasets import load_digits


def conv2d(image, kernel):
    kh, kw = kernel.shape
    out = np.zeros((image.shape[0] - kh + 1, image.shape[1] - kw + 1))
    for i in range(out.shape[0]):
        for j in range(out.shape[1]):
            out[i, j] = (image[i:i + kh, j:j + kw] * kernel).sum()
    return out


image = np.kron(load_digits().images[0], np.ones((4, 4)))   # 把 8×8 的“0”放大到 32×32
kernels = {
    "vertical edges": np.array([[-1, 0, 1]] * 3, dtype=float),
    "horizontal edges": np.array([[-1, 0, 1]] * 3, dtype=float).T,
    "blur": np.ones((3, 3)) / 9,
}
fig, axes = plt.subplots(1, 4, figsize=(10, 2.8))
axes[0].imshow(image, cmap="gray_r")
axes[0].set_title("input")
for ax, (name, k) in zip(axes[1:], kernels.items()):
    out = conv2d(image, k)
    if name == "blur":
        ax.imshow(out, cmap="gray_r")
    else:
        lim = np.abs(out).max()
        ax.imshow(out, cmap="RdBu", vmin=-lim, vmax=lim)   # 白色为 0，红蓝表示两个方向的边缘
    ax.set_title(name)
for ax in axes:
    ax.axis("off")
plt.show()
```

在 CNN 里，**卷积核的数值不是人设计的，而是训练学出来的**，就像全连接层的权重一样。

## CNN 的三个关键思想

1. **局部连接**：每个输出只看一小块区域，符合“图像特征是局部的”这一事实。
2. **权重共享**：同一个卷积核扫过整张图，在左上角能检测竖线，在右下角也能。参数量大大减少。
3. **层层抽象**：浅层检测边缘，中层组合出纹理、零件（眼睛、轮子），深层识别整个物体。

```python try
# 输入一张 224×224 的彩色图片（3 个通道）
full = 224 * 224 * 3 * 1000          # 全连接到 1000 个神经元
conv = 3 * 3 * 3 * 64                # 64 个 3×3 卷积核
print(f"全连接层参数：{full:,}")
print(f"卷积层参数：  {conv:,}")
print(f"相差 {full // conv:,} 倍")
```

## 池化

**池化**把特征图缩小，例如 2×2 **最大池化**：每个 2×2 的区域只保留最大值。它减少了计算量，也让网络对微小的平移不那么敏感。

```python try
import numpy as np

feature = np.array([[1, 3, 2, 0],
                    [4, 6, 1, 1],
                    [0, 2, 9, 5],
                    [1, 1, 3, 7]])
pooled = feature.reshape(2, 2, 2, 2).max(axis=(1, 3))
print(pooled)
```

典型的 CNN 结构就是“卷积 → ReLU → 池化”重复几次，最后接全连接层输出类别。LeNet（1998，识别手写支票）、AlexNet（2012，引爆深度学习热潮）、ResNet（2015，引入“残差连接”训练上百层的网络）都是这种思路。

## RNN：带记忆的网络

语言、语音、股价都是**序列**：顺序很重要，长度也不固定。**循环神经网络**（RNN）逐个读入序列元素，同时维护一个**隐藏状态** `h`，作为对已读内容的“记忆”：

```
h_t = tanh(x_t @ Wx + h_(t-1) @ Wh + b)
```

每一步都用**同一组**权重，所以能处理任意长度的序列。

```python try
import numpy as np

rng = np.random.default_rng(0)
vocab = {"我": 0, "爱": 1, "学": 2, "习": 3}
embed = rng.normal(0, 1, (4, 3))         # 每个字用 3 维向量表示
Wx = rng.normal(0, 0.5, (3, 5))
Wh = rng.normal(0, 0.5, (5, 5))
b = np.zeros(5)

h = np.zeros(5)                          # 初始记忆为空
for ch in "我爱学习":
    x = embed[vocab[ch]]
    h = np.tanh(x @ Wx + h @ Wh + b)     # 新记忆 = f(当前输入, 旧记忆)
    print(f"读入「{ch}」后的隐藏状态：{h.round(2)}")
```

读完整句话后，最后的 `h` 就浓缩了整句话的信息，可以接一个输出层做情感分类、预测下一个字等。

## RNN 的问题与改进

RNN 训练时，梯度要沿着时间一步步往回传，序列一长就会出现**梯度消失**，网络记不住很久以前的内容。**LSTM** 和 **GRU** 引入了“门”结构，由网络自己决定记住什么、遗忘什么，大大缓解了这个问题，曾是机器翻译、语音识别的主力。

但 RNN 必须一步一步按顺序计算，难以并行，训练很慢。2017 年提出的 **Transformer** 用“注意力机制”让每个位置直接查看所有其他位置，既能处理长距离依赖，又能高度并行。今天的大模型几乎都基于 Transformer，下一关会介绍它。

| 结构 | 擅长的数据 | 核心思想 | 代表应用 |
| --- | --- | --- | --- |
| 全连接网络 | 表格、固定长度向量 | 每个神经元连接所有输入 | 简单分类、回归 |
| CNN | 图像、网格数据 | 局部连接 + 权重共享 | 图像分类、目标检测、人脸识别 |
| RNN / LSTM | 序列 | 隐藏状态循环传递 | 早期的机器翻译、语音识别 |
| Transformer | 序列（也可用于图像） | 注意力机制 | 大模型、机器翻译 |

## 小结

- 卷积用小卷积核在图上滑动提取局部特征；卷积核的数值靠训练学出来。
- CNN 靠局部连接、权重共享、层层抽象来高效处理图像；池化用于缩小特征图。
- RNN 用隐藏状态记住序列信息，长序列容易梯度消失；LSTM/GRU 用门结构缓解。
- Transformer 用注意力机制取代循环，是大模型的基础。

## 扩展阅读

- [CNN Explainer](https://poloclub.github.io/cnn-explainer/)（英文）：交互式可视化，在浏览器里逐层点开一个真实的 CNN，看卷积、ReLU 和池化各做了什么。
- [动手学深度学习：图像卷积](https://zh.d2l.ai/chapter_convolutional-neural-networks/conv-layer.html)：从互相关运算讲起，演示边缘检测卷积核，以及怎样从数据中学出卷积核。
- [CS231n: Convolutional Neural Networks](https://cs231n.github.io/convolutional-networks/)（英文）：斯坦福经典笔记，详细讲卷积层的尺寸计算、参数共享、池化层和经典网络结构。
- [动手学深度学习：循环神经网络](https://zh.d2l.ai/chapter_recurrent-neural-networks/rnn.html)：讲隐藏状态怎样保存序列信息，以及怎样用 RNN 搭一个字符级语言模型。
- [Understanding LSTM Networks](https://colah.github.io/posts/2015-08-Understanding-LSTMs/)（英文）：经典的图解博客，一步步拆开 LSTM 的遗忘门、输入门和输出门，看完就懂“门”的含义。
