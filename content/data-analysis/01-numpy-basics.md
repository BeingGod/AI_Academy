---
title: NumPy 数组基础
---
# NumPy 数组基础

**NumPy** 是 Python 科学计算的基石，Pandas、scikit-learn、PyTorch 都建立在它的思想之上。它的核心是 `ndarray`——一个装着**同类型数据**的多维数组。

> 第一次运行含 `import numpy` 的代码时，页面需要下载并加载 NumPy，大约要等几秒钟，之后就很快了。

## 创建数组

```python try
import numpy as np

a = np.array([1, 2, 3, 4])
print(a, type(a))

b = np.array([[1, 2, 3], [4, 5, 6]])    # 二维数组（矩阵）
print(b)

print(np.zeros(3))             # 全 0
print(np.ones((2, 3)))         # 全 1，形状 2 行 3 列
print(np.arange(0, 10, 2))     # 类似 range
print(np.linspace(0, 1, 5))    # 0 到 1 均匀取 5 个点
```

## 数组的属性

```python try
import numpy as np

m = np.array([[1, 2, 3], [4, 5, 6]])
print("形状 shape：", m.shape)     # (行数, 列数)
print("维数 ndim：", m.ndim)
print("元素个数 size：", m.size)
print("数据类型 dtype：", m.dtype)

f = np.array([1, 2.5, 3])
print(f.dtype)                      # 有小数，全部变成浮点数
```

`shape` 是最重要的属性。机器学习中，数据通常是形状为 `(样本数, 特征数)` 的二维数组。

## 索引和切片

```python try
import numpy as np

a = np.arange(10)
print(a[0], a[-1])
print(a[2:5])
print(a[::2])

m = np.array([[1, 2, 3],
              [4, 5, 6],
              [7, 8, 9]])
print(m[1, 2])        # 第 1 行第 2 列（从 0 开始）
print(m[0])           # 第 0 行
print(m[:, 1])        # 第 1 列
print(m[:2, 1:])      # 前两行、从第 1 列开始
```

二维数组用 `m[行, 列]` 访问，`:` 表示“这一维全部”。

## 布尔索引

用条件筛选元素，是 NumPy 和 Pandas 中最常用的技巧之一：

```python try
import numpy as np

scores = np.array([55, 78, 92, 60, 43, 88])
mask = scores >= 60
print(mask)
print(scores[mask])                        # 及格的分数
print(scores[(scores >= 60) & (scores < 90)])   # 多个条件用 & 和 |，每个条件加括号
print((scores < 60).sum(), "人不及格")      # True 当作 1 来求和
```

## 改变形状

```python try
import numpy as np

a = np.arange(12)
m = a.reshape(3, 4)
print(m)
print(m.reshape(2, -1))      # -1 表示“自动推算”
print(m.T)                   # 转置
print(m.flatten())           # 展平成一维
```

## 随机数组

```python try
import numpy as np

rng = np.random.default_rng(0)        # 带种子的随机数生成器
print(rng.random(3))                  # [0, 1) 均匀分布
print(rng.integers(1, 7, size=5))     # 掷 5 次骰子
print(rng.normal(0, 1, size=(2, 3)))  # 标准正态分布
```

## 小结

- `np.array` 创建数组，`zeros/ones/arange/linspace` 快速生成数组。
- `shape`、`dtype` 是最常看的属性。
- `m[行, 列]` 索引，`:` 取整个维度；布尔索引用来筛选数据。
- `reshape` 改变形状，`.T` 转置。

## 扩展阅读

- [NumPy: the absolute basics for beginners](https://numpy.org/doc/stable/user/absolute_beginners.html)（英文）：NumPy 官方入门指南，从创建数组、看 shape 到 reshape 都配了图，适合把本章内容系统过一遍。
- [NumPy 创建数组](https://www.runoob.com/numpy/numpy-array-creation.html)：菜鸟教程的中文速查页，把 zeros、ones、arange、linspace 等创建方法和参数逐个列清楚。
- [Indexing on ndarrays：Boolean array indexing](https://numpy.org/doc/stable/user/basics.indexing.html#boolean-array-indexing)（英文）：官方索引指南，讲清切片和布尔索引的规则，筛选数据前看一遍能少踩坑。
- [Random Generator](https://numpy.org/doc/stable/reference/random/generator.html)（英文）：官方推荐的 `default_rng` 随机数用法，介绍各种随机分布和固定种子的写法。
