---
title: PyTorch 入门（阅读）
---
# PyTorch 入门（阅读）

前面我们用 NumPy 手写了前向传播、反向传播和梯度下降。实际工作中，大家使用深度学习框架，最流行的是 **PyTorch**（另一个常见框架是 TensorFlow/Keras）。框架帮你做三件事：

1. **自动求导**：只写前向传播，反向传播自动完成；
2. **现成的组件**：各种层、激活函数、损失函数、优化器；
3. **GPU 加速**：同样的代码放到显卡上，速度快几十倍。

> 浏览器里无法运行 PyTorch，所以本章的代码**只用于阅读**，没有「尝试一下」按钮。想动手的话，可以在自己的电脑上执行 `pip install torch` 后运行。本章最后的编程挑战仍然用 NumPy 完成。

## 张量：带梯度的 NumPy 数组

PyTorch 的 `Tensor` 和 NumPy 数组非常像：

```python
import torch

a = torch.tensor([[1.0, 2.0], [3.0, 4.0]])
print(a.shape)            # torch.Size([2, 2])
print(a @ a.T)            # 矩阵乘法，和 NumPy 一样
print(a.mean(dim=0))      # NumPy 里叫 axis，PyTorch 里叫 dim
print(a.numpy())          # 转成 NumPy 数组
print(torch.from_numpy(a.numpy()))   # 再转回来
```

| NumPy | PyTorch |
| --- | --- |
| `np.array(...)` | `torch.tensor(...)` |
| `np.zeros((2, 3))` | `torch.zeros(2, 3)` |
| `x.reshape(...)` | `x.reshape(...)` 或 `x.view(...)` |
| `axis=0` | `dim=0` |
| `np.maximum(0, x)` | `torch.relu(x)` |

## 自动求导

创建张量时设置 `requires_grad=True`，PyTorch 就会记录对它做过的所有运算（构建计算图）。调用 `.backward()`，梯度会自动计算并存进 `.grad`：

```python
import torch

x, y = torch.tensor(2.0), torch.tensor(7.0)
w = torch.tensor(1.5, requires_grad=True)
b = torch.tensor(0.5, requires_grad=True)

loss = (w * x + b - y) ** 2
loss.backward()                # 反向传播，一行搞定
print(w.grad, b.grad)          # tensor(-14.) tensor(-7.)
```

结果和“反向传播”一章手算的完全一样，只是不用再自己推导了。

## 定义网络

用 `nn.Module` 定义网络，只需要写**前向传播**。下面是和本关编程挑战结构相同的 64 → 32 → 10 网络：

```python
import torch
from torch import nn


class DigitNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.hidden = nn.Linear(64, 32)    # 包含 W1 和 b1，自动初始化
        self.out = nn.Linear(32, 10)       # 包含 W2 和 b2

    def forward(self, x):
        h = torch.relu(self.hidden(x))
        return self.out(h)                 # 输出 logits（未经过 softmax 的分数）


model = DigitNet()
print(model)
print(sum(p.numel() for p in model.parameters()))   # 2410，和我们手算的一样
```

注意 `forward` 返回的是未经过 Softmax 的分数（logits）。PyTorch 的 `nn.CrossEntropyLoss` 会在内部完成 Softmax 和交叉熵，这样数值更稳定。

也可以用 `nn.Sequential` 更简洁地写：

```python
model = nn.Sequential(nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 10))
```

## 训练循环

PyTorch 的训练循环有固定的“五步”，几乎所有项目都长这样：

```python
import torch
from torch import nn
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split

X, y = load_digits(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X / 16.0, y, test_size=0.25, random_state=0)
X_train = torch.tensor(X_train, dtype=torch.float32)
y_train = torch.tensor(y_train)
X_test = torch.tensor(X_test, dtype=torch.float32)
y_test = torch.tensor(y_test)

model = nn.Sequential(nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 10))
loss_fn = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.01)

for epoch in range(100):
    logits = model(X_train)              # 1. 前向传播
    loss = loss_fn(logits, y_train)      # 2. 计算损失
    optimizer.zero_grad()                # 3. 清空上一步的梯度（PyTorch 默认会累加梯度）
    loss.backward()                      # 4. 反向传播
    optimizer.step()                     # 5. 更新参数

with torch.no_grad():                    # 评估时不需要记录梯度
    accuracy = (model(X_test).argmax(dim=1) == y_test).float().mean()
print(f"测试集准确率：{accuracy:.3f}")
```

对照我们的 NumPy 版本：第 1、2 步是前向传播和损失，第 4 步替代了手写的 `backward`，第 5 步替代了 `W -= lr * dW`。忘记写第 3 步 `zero_grad()` 是新手最常见的错误，梯度会越积越大。

## 小批量与 GPU

数据量大时，用 `DataLoader` 自动打乱和切分小批量；有显卡时，把模型和数据都移到 GPU 上：

```python
from torch.utils.data import DataLoader, TensorDataset

device = "cuda" if torch.cuda.is_available() else "cpu"
model = model.to(device)
loader = DataLoader(TensorDataset(X_train, y_train), batch_size=32, shuffle=True)

for epoch in range(10):
    model.train()                                    # 训练模式（Dropout 生效）
    for xb, yb in loader:
        xb, yb = xb.to(device), yb.to(device)
        loss = loss_fn(model(xb), yb)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
    model.eval()                                     # 评估模式（Dropout 关闭）
```

## 保存与加载

```python
torch.save(model.state_dict(), "digits.pt")         # 只保存参数

model = nn.Sequential(nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 10))
model.load_state_dict(torch.load("digits.pt"))
model.eval()
```

## 卷积网络长什么样

上一章介绍的 CNN，在 PyTorch 里只是换几个层：

```python
cnn = nn.Sequential(
    nn.Conv2d(1, 16, kernel_size=3, padding=1),   # 1 个输入通道（灰度），16 个卷积核
    nn.ReLU(),
    nn.MaxPool2d(2),                              # 8×8 → 4×4
    nn.Conv2d(16, 32, kernel_size=3, padding=1),
    nn.ReLU(),
    nn.MaxPool2d(2),                              # 4×4 → 2×2
    nn.Flatten(),
    nn.Linear(32 * 2 * 2, 10),
)
```

## 对照：NumPy 版本

下面是本关学过的 NumPy 写法和 PyTorch 写法的对照，这个实例可以运行。它用 NumPy 实现了一个“迷你自动求导”的单层模型，帮助你体会框架在背后做了什么：

```python try
import numpy as np


class Linear:
    """一个记得自己输入、能自己算梯度的全连接层，类似 nn.Linear。"""

    def __init__(self, n_in, n_out, rng):
        self.W = rng.normal(0, np.sqrt(1 / n_in), (n_in, n_out))
        self.b = np.zeros(n_out)

    def forward(self, x):
        self.x = x                       # 前向时保存输入，反向时要用
        return x @ self.W + self.b

    def backward(self, grad_out):
        self.dW = self.x.T @ grad_out
        self.db = grad_out.sum(axis=0)
        return grad_out @ self.W.T

    def step(self, lr):                  # 类似 optimizer.step()
        self.W -= lr * self.dW
        self.b -= lr * self.db


rng = np.random.default_rng(0)
X = rng.normal(size=(100, 3))
y = X @ np.array([[2.0], [-1.0], [0.5]]) + 3
layer = Linear(3, 1, rng)
for epoch in range(200):
    pred = layer.forward(X)
    loss = ((pred - y) ** 2).mean()
    layer.backward(2 * (pred - y) / len(X))
    layer.step(0.1)
print("学到的 W：", layer.W.ravel().round(3), " b：", layer.b.round(3), " loss：", round(loss, 6))
```

PyTorch 的每一层本质上都是这样：前向时记住需要的值，反向时算出梯度。区别只是它为几百种运算都写好了 `backward`，并且能自动把它们串起来。

## 小结

- PyTorch 张量类似 NumPy 数组，还能自动求导、在 GPU 上运行。
- 用 `nn.Module` 或 `nn.Sequential` 定义网络，只写前向传播。
- 训练五步：前向、算损失、`zero_grad`、`backward`、`step`。
- `nn.CrossEntropyLoss` 接收未经 Softmax 的 logits；评估时用 `model.eval()` 和 `torch.no_grad()`。

## 扩展阅读

- [Tensors](https://docs.pytorch.org/tutorials/beginner/basics/tensorqs_tutorial.html)（英文）：PyTorch 官方教程，讲张量的创建、运算、和 NumPy 互相转换以及移到 GPU 上。
- [Automatic Differentiation with torch.autograd](https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html)（英文）：官方教程讲 requires_grad、计算图和 backward，看完就知道梯度是怎么自动算出来的。
- [Build the Neural Network](https://docs.pytorch.org/tutorials/beginner/basics/buildmodel_tutorial.html)（英文）：官方教程用 nn.Module、nn.Sequential 搭一个分类网络，和本章的写法完全一致。
- [Optimizing Model Parameters](https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html)（英文）：官方教程完整讲解训练循环：损失函数、优化器、zero_grad、backward 和 step。
- [Save and Load the Model](https://docs.pytorch.org/tutorials/beginner/basics/saveloadrun_tutorial.html)（英文）：官方教程讲 state_dict 的保存和加载，以及加载后为什么要调用 model.eval()。
