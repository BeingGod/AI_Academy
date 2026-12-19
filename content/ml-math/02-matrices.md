---
title: 矩阵与线性变换
---
# 矩阵与线性变换

把很多个向量按行叠起来，就得到**矩阵**。在机器学习中，数据集通常是一个 `(样本数, 特征数)` 的矩阵 `X`：每一行是一个样本，每一列是一个特征。

## 矩阵的形状与转置

```python try
import numpy as np

X = np.array([[170, 65],
              [160, 50],
              [180, 80],
              [175, 70]])     # 4 个人，每人 2 个特征：身高、体重
print("形状：", X.shape)       # (4, 2)
print("第 2 个人：", X[1])
print("所有人的体重：", X[:, 1])
print("转置后的形状：", X.T.shape)
print(X.T)
```

**转置**（`.T`）把行变成列、列变成行，形状 `(m, n)` 变成 `(n, m)`。

## 矩阵乘向量：一次算出所有预测

上一章用点积给**一个**样本做预测。把所有样本放进矩阵 `X`，一次矩阵乘法 `X @ w` 就能算出**所有**样本的预测：

```python try
import numpy as np

X = np.array([[120.0, 3, 10],
              [80.0, 2, 25],
              [150.0, 4, 2]])          # 3 套房子
w = np.array([0.8, 5.0, -1.2])
b = 20.0

print("逐个计算：", [float(x @ w + b) for x in X])
print("矩阵计算：", X @ w + b)
```

`X @ w` 的第 i 个结果，正是 `X` 的第 i 行与 `w` 的点积。这就是“向量化”：用矩阵运算代替循环。

## 矩阵乘矩阵

`A @ B` 的第 i 行第 j 列 = `A` 的第 i 行与 `B` 的第 j 列的点积。形状规则：`(m, n) @ (n, k) → (m, k)`，**中间的维度必须相等**。

```python try
import numpy as np

A = np.array([[1, 2],
              [3, 4],
              [5, 6]])        # (3, 2)
B = np.array([[1, 0, 2],
              [0, 1, 3]])     # (2, 3)
C = A @ B
print(C.shape)
print(C)
print("C[0, 2] =", A[0] @ B[:, 2])

print("B @ A 的形状：", (B @ A).shape)   # 顺序不同，结果也不同
```

神经网络的一层，本质上就是 `输出 = 输入 @ W + b`：输入是 `(样本数, 输入维度)`，权重 `W` 是 `(输入维度, 输出维度)`。

```python try
import numpy as np

# 预期报错：形状不匹配
A = np.ones((3, 2))
B = np.ones((3, 2))
print(A @ B)
```

遇到 `matmul: Input operand ... has a mismatch` 这类错误，先打印两边的 `shape` 检查中间维度。

## 矩阵是一种“变换”

矩阵乘向量，可以理解为把向量**变换**到新的位置：旋转、缩放、拉伸。下面用一个旋转矩阵把正方形转 30 度，再用另一个矩阵把它横向拉伸：

```python try
import numpy as np
import matplotlib.pyplot as plt

square = np.array([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], dtype=float)
t = np.radians(30)
R = np.array([[np.cos(t), -np.sin(t)],
              [np.sin(t), np.cos(t)]])     # 旋转
S = np.array([[2.0, 0.0],
              [0.0, 1.0]])                 # x 方向放大 2 倍

rotated = square @ R.T                     # 每一行是一个点
stretched = square @ S.T

plt.figure(figsize=(5, 4))
plt.plot(square[:, 0], square[:, 1], "o-", label="original")
plt.plot(rotated[:, 0], rotated[:, 1], "o-", label="rotate 30°")
plt.plot(stretched[:, 0], stretched[:, 1], "o-", label="stretch x2")
plt.axis("equal")
plt.grid(alpha=0.3)
plt.legend()
plt.show()
```

## 单位矩阵与逆矩阵

**单位矩阵** `I` 对角线是 1、其余是 0，任何矩阵乘它都不变。如果 `A @ A⁻¹ = I`，`A⁻¹` 叫 `A` 的**逆矩阵**。用逆矩阵可以解线性方程组：

```python try
import numpy as np

# 解方程组：2x + y = 5，  x + 3y = 10
A = np.array([[2.0, 1.0],
              [1.0, 3.0]])
b = np.array([5.0, 10.0])

print(np.eye(2))                     # 单位矩阵
A_inv = np.linalg.inv(A)
print(A @ A_inv)                     # ≈ 单位矩阵
print("解：", np.linalg.solve(A, b))  # 推荐：比先求逆更稳定
```

线性回归有一个“直接求解”的公式就要用到矩阵求逆。但数据量大时求逆太慢，所以机器学习更常用下一章要学的**梯度下降**一步步逼近答案。

## 小结

- 数据集是 `(样本数, 特征数)` 的矩阵；`.T` 转置。
- `X @ w` 一次算出所有样本的预测；`(m, n) @ (n, k) → (m, k)`。
- 矩阵可以看作对向量的变换（旋转、缩放）。
- `np.linalg.solve` 解线性方程组；`np.eye` 生成单位矩阵。

## 扩展阅读

- [Linear transformations and matrices](https://www.3blue1brown.com/lessons/linear-transformations)（英文）：3Blue1Brown 用动画说明“矩阵就是一种变换”，看完旋转、缩放就有直观感觉了。
- [Matrix multiplication as composition](https://www.3blue1brown.com/lessons/matrix-multiplication)（英文）：把矩阵乘矩阵解释成两次变换的叠加，顺便讲清为什么乘法顺序不能随便交换。
- [Inverse matrices, column space, and null space](https://www.3blue1brown.com/lessons/inverse-matrices)（英文）：讲逆矩阵和解线性方程组的几何意义，帮你理解 solve 什么时候有解。
- [动手学深度学习：矩阵–向量积](https://zh.d2l.ai/chapter_preliminaries/linear-algebra.html#矩阵向量积)：中文讲解矩阵乘向量、矩阵乘矩阵及其形状规则，配有可运行代码。
- [numpy.linalg.solve](https://numpy.org/doc/stable/reference/generated/numpy.linalg.solve.html)（英文）：NumPy 官方文档，说明 solve 的输入形状、返回值和矩阵不可逆时的报错。
