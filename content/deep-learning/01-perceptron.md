---
title: 神经元与感知机
---
# 神经元与感知机

**深度学习**是机器学习的一个分支，用多层**神经网络**从数据中自动学习特征。图像识别、语音识别、机器翻译、大模型，背后都是深度学习。

本关不依赖任何深度学习框架，而是**用 NumPy 从零搭建神经网络**。弄懂了这些，再去学 PyTorch 就只是换一套写法。

## 从生物神经元到人工神经元

生物神经元从树突接收信号，信号累积超过某个阈值时被“激活”，通过轴突把信号传给下一个神经元。

人工神经元模仿了这个过程：

1. 接收多个输入 `x₁, x₂, …, xₙ`；
2. 每个输入乘以一个**权重** `wᵢ`，再加上**偏置** `b`，得到加权和 `z = w·x + b`；
3. 把 `z` 送进**激活函数**，得到输出。

是不是很眼熟？前一关的线性回归和逻辑回归，其实就是**一个**神经元。

```python try
import numpy as np


def neuron(x, w, b):
    z = x @ w + b                  # 加权求和
    return 1 / (1 + np.exp(-z))    # Sigmoid 激活


# 判断“今天去不去跑步”：[天气好, 有空, 下雨]
x = np.array([1, 1, 0])
w = np.array([2.0, 3.0, -4.0])     # 下雨是强烈的负面因素
b = -2.5
print(f"去跑步的概率：{neuron(x, w, b):.3f}")
print(f"如果下雨：{neuron(np.array([1, 1, 1]), w, b):.3f}")
```

## 感知机

**感知机**（Perceptron）是 1958 年提出的最早的神经网络。它的激活函数是**阶跃函数**：`z ≥ 0` 输出 1，否则输出 0。

感知机的学习规则很简单：对每个样本，预测错了就调整权重：

`w = w + 学习率 × (真实值 - 预测值) × x`

用它来学习逻辑“与”（AND）：只有两个输入都是 1 时输出 1。

```python try
import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
y = np.array([0, 0, 0, 1])             # AND

w, b, lr = np.zeros(2), 0.0, 0.1
for epoch in range(10):
    errors = 0
    for xi, target in zip(X, y):
        pred = int(xi @ w + b >= 0)
        update = lr * (target - pred)
        w += update * xi
        b += update
        errors += int(update != 0)
    print(f"第 {epoch + 1} 轮，错误 {errors} 个，w = {w}, b = {b:.1f}")
    if errors == 0:
        break

print("预测：", [int(xi @ w + b >= 0) for xi in X])
```

学到的 `w` 和 `b` 定义了一条直线，把输出 1 的点和输出 0 的点分开：

```python try
import numpy as np
import matplotlib.pyplot as plt

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
y = np.array([0, 0, 0, 1])
w, b = np.array([0.2, 0.1]), -0.2      # 上一个实例学到的参数

plt.figure(figsize=(4, 4))
plt.scatter(X[:, 0], X[:, 1], c=y, cmap="coolwarm", s=200, edgecolor="black")
xs = np.linspace(-0.5, 1.5, 10)
plt.plot(xs, -(w[0] * xs + b) / w[1], "k--", label="w·x + b = 0")
plt.xlim(-0.5, 1.5)
plt.ylim(-0.5, 1.5)
plt.legend()
plt.title("Perceptron learns AND")
plt.show()
```

## 异或问题：单个神经元的极限

再试试**异或**（XOR）：两个输入不同时输出 1。

```python try
import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
y = np.array([0, 1, 1, 0])             # XOR

w, b, lr = np.zeros(2), 0.0, 0.1
for epoch in range(100):
    for xi, target in zip(X, y):
        update = lr * (target - int(xi @ w + b >= 0))
        w += update * xi
        b += update
pred = [int(xi @ w + b >= 0) for xi in X]
print("预测：", pred, " 正确答案：", list(y))
print("准确率：", np.mean(np.array(pred) == y))
```

无论训练多久，感知机都学不会 XOR。因为在平面上，**找不到一条直线**能把 (0,1)、(1,0) 和 (0,0)、(1,1) 分开。1969 年，这个发现让神经网络研究陷入了长达十多年的低谷。

## 解决办法：多层

把神经元**分层堆叠**，就能解决 XOR。下面手动设定一个两层网络的权重：隐藏层的两个神经元分别计算 OR 和 AND，输出层计算“OR 且非 AND”，正好就是 XOR。

```python try
import numpy as np


def step(z):
    return (z >= 0).astype(int)


X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])

W1 = np.array([[1, 1],      # 第 1 列：OR 神经元的权重
               [1, 1]])     # 第 2 列：AND 神经元的权重
b1 = np.array([-0.5, -1.5])
W2 = np.array([1, -2])      # OR 且 非AND
b2 = -0.5

hidden = step(X @ W1 + b1)
output = step(hidden @ W2 + b2)
print("隐藏层输出（OR, AND）：\n", hidden)
print("XOR：", output)
```

多层网络的每一层都在把数据**变换到新的空间**。在隐藏层的空间里，原本线性不可分的 XOR 变得可分了。层数越多，网络能表示的函数就越复杂，这就是“深度”学习中“深度”的含义。

剩下的问题是：权重不能每次都手动设定，必须让网络**自己学**。后面几章要解决的就是这个问题：激活函数、前向传播、反向传播。

## 小结

- 人工神经元：加权求和 `z = w·x + b`，再经过激活函数。
- 感知机用阶跃函数做激活，只能处理线性可分的问题，学不会 XOR。
- 把神经元分层堆叠，能表示更复杂的函数，这就是神经网络。

## 扩展阅读

- [动手学深度学习：多层感知机](https://zh.d2l.ai/chapter_multilayer-perceptrons/mlp.html)：从线性模型的局限和 XOR 问题讲起，说明加上隐藏层后网络为什么能表示更复杂的函数。
- [But what is a Neural Network?](https://www.3blue1brown.com/lessons/neural-networks/)（英文）：3Blue1Brown 的经典动画，以手写数字识别为例，直观讲清神经元、权重和分层结构。
- [Neural Networks and Deep Learning 第 1 章](https://neuralnetworksanddeeplearning.com/chap1.html)（英文）：Michael Nielsen 的免费在线书，从感知机讲到 S 型神经元，再搭出识别手写数字的网络。
- [神经网络](https://developers.google.com/machine-learning/crash-course/neural-networks?hl=zh-cn)：Google 速成课程的神经网络单元，用交互练习演示为什么非线性问题需要隐藏层。
- [A Neural Network Playground](https://playground.tensorflow.org/)（英文）：在浏览器里调整层数和神经元个数，亲眼看网络怎样把异或这类线性不可分的数据分开。
