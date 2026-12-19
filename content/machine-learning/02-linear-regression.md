---
title: 线性回归
---
# 线性回归

**线性回归**是最简单、最常用的回归模型：假设标签是特征的加权和，`ŷ = w₁x₁ + w₂x₂ + … + b`。上一关你已经用梯度下降手写过只有一个特征的版本，这一章用 scikit-learn 来做。

## 一个特征

```python try
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
area = rng.uniform(40, 150, 60)                       # 面积（平方米）
price = 1.2 * area + 30 + rng.normal(0, 12, 60)       # 价格（万元）

X = area.reshape(-1, 1)          # sklearn 要求 X 是二维的：(样本数, 特征数)
model = LinearRegression()
model.fit(X, price)

print("权重 w：", model.coef_)
print("偏置 b：", model.intercept_)
print("100 平米预测价格：", model.predict([[100]]))
```

注意 `X` 必须是**二维**的。只有一个特征时，用 `reshape(-1, 1)` 把一维数组变成一列。

学到的参数存放在以下划线结尾的属性里：`coef_`（权重）和 `intercept_`（偏置）。sklearn 约定，**训练后才有的属性都以 `_` 结尾**。

```python try
import numpy as np
import matplotlib.pyplot as plt
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
area = rng.uniform(40, 150, 60)
price = 1.2 * area + 30 + rng.normal(0, 12, 60)
model = LinearRegression().fit(area.reshape(-1, 1), price)

xs = np.linspace(40, 150, 2).reshape(-1, 1)
plt.figure(figsize=(5, 3.5))
plt.scatter(area, price, s=14, alpha=0.7)
plt.plot(xs, model.predict(xs), color="#e8453c", label="fitted line")
plt.xlabel("area")
plt.ylabel("price")
plt.legend()
plt.show()
```

## 多个特征：糖尿病数据集

sklearn 自带的**糖尿病数据集**有 442 位病人、10 个特征（年龄、BMI、血压等，已经标准化），标签是一年后的病情指标。

```python try
import pandas as pd  # as_frame=True 需要 pandas
from sklearn.datasets import load_diabetes
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split

data = load_diabetes(as_frame=True)
X, y = data.data, data.target
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

model = LinearRegression().fit(X_train, y_train)
for name, w in sorted(zip(X.columns, model.coef_), key=lambda t: -abs(t[1]))[:5]:
    print(f"{name:>4}: {w:8.1f}")
```

因为这些特征已经被缩放到同样的范围，权重的绝对值大小可以粗略反映特征的重要性。

## 回归模型怎么评估

| 指标 | 含义 | 越……越好 |
| --- | --- | --- |
| MAE | 平均绝对误差 | 小 |
| MSE / RMSE | 均方误差 / 它的平方根 | 小 |
| R²（决定系数） | 模型解释了标签多少比例的变化；1 是完美，0 相当于永远预测平均值 | 大 |

```python try
from sklearn.datasets import load_diabetes
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

X, y = load_diabetes(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
pred = LinearRegression().fit(X_train, y_train).predict(X_test)

print(f"MAE  = {mean_absolute_error(y_test, pred):.1f}")
print(f"RMSE = {mean_squared_error(y_test, pred) ** 0.5:.1f}")
print(f"R²   = {r2_score(y_test, pred):.3f}")
print(f"标签的标准差 = {y_test.std():.1f}")
```

R² 约 0.45，说明模型抓住了一部分规律，但还远不完美。医疗数据本身噪声就大，这很正常。

## 曲线也能用“线性”模型

如果数据呈曲线，可以先构造新特征 `x²`、`x³`，再做线性回归。这叫**多项式回归**，“线性”指的是对参数线性，而不是对 `x` 线性。

```python try
import numpy as np
import matplotlib.pyplot as plt
from sklearn.linear_model import LinearRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures

rng = np.random.default_rng(1)
x = np.sort(rng.uniform(-3, 3, 40))
y = 0.5 * x ** 2 - x + 2 + rng.normal(0, 0.5, 40)
X = x.reshape(-1, 1)
xs = np.linspace(-3, 3, 200).reshape(-1, 1)

plt.figure(figsize=(6, 3.8))
plt.scatter(x, y, s=14, color="gray")
for degree, color in [(1, "#9cc6f7"), (2, "#056de8"), (15, "#e8453c")]:
    model = make_pipeline(PolynomialFeatures(degree), LinearRegression()).fit(X, y)
    plt.plot(xs, model.predict(xs), color=color, label=f"degree {degree}")
plt.ylim(-1, 10)
plt.legend()
plt.show()
```

- 1 次：一条直线，太简单，抓不住弯曲，叫**欠拟合**。
- 2 次：刚好。
- 15 次：为了穿过每个点而剧烈扭动，在新数据上会很糟，叫**过拟合**。

`make_pipeline` 把“构造特征”和“模型”串成一个整体，后面的“特征工程”一章会详细介绍。

## 正则化：给权重加个“紧箍咒”

防止过拟合的常用办法是**正则化**：在损失里加上对大权重的惩罚，迫使模型更“简单”。

- **Ridge（岭回归）**：惩罚权重的平方和，让权重整体变小。
- **Lasso**：惩罚权重的绝对值之和，会把不重要的权重直接压成 0，相当于自动挑选特征。

参数 `alpha` 控制惩罚力度，越大模型越简单。

```python try
import numpy as np
from sklearn.linear_model import LinearRegression, Ridge, Lasso
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

rng = np.random.default_rng(0)
x = rng.uniform(-3, 3, 20)                       # 只有 20 个训练样本，12 次多项式很容易过拟合
y = 0.5 * x ** 2 - x + 2 + rng.normal(0, 0.5, 20)
x_new = rng.uniform(-3, 3, 200)
y_new = 0.5 * x_new ** 2 - x_new + 2 + rng.normal(0, 0.5, 200)

for name, reg in [("无正则化", LinearRegression()), ("Ridge", Ridge(alpha=1.0)), ("Lasso", Lasso(alpha=0.05, max_iter=50000))]:
    model = make_pipeline(PolynomialFeatures(12), StandardScaler(), reg)
    model.fit(x.reshape(-1, 1), y)
    weights = model[-1].coef_
    print(f"{name:<6} 新数据 R² = {model.score(x_new.reshape(-1, 1), y_new):7.3f}，"
          f"最大权重 {np.abs(weights).max():9.2f}，为 0 的权重 {np.sum(np.abs(weights) < 1e-6)} 个")
```

不加正则化时，权重大到上百，在新数据上的 R² 明显偏低；加上 Ridge 或 Lasso 后，权重被压小，新数据上的表现反而更好。Lasso 还把多数权重直接变成了 0。

## 小结

- `LinearRegression` 学习 `coef_`（权重）和 `intercept_`（偏置）；`X` 必须是二维的。
- 回归指标：MAE、RMSE 越小越好，R² 越接近 1 越好。
- 用多项式特征可以拟合曲线，但次数太高会过拟合。
- Ridge、Lasso 通过正则化抑制过拟合，Lasso 还能挑选特征。

## 扩展阅读

- [线性回归](https://developers.google.com/machine-learning/crash-course/linear-regression?hl=zh-cn)：Google 机器学习速成课程的线性回归单元，配有交互练习，讲清损失函数和梯度下降。
- [动手学深度学习：线性回归](https://zh.d2l.ai/chapter_linear-regression/linear-regression.html)：从模型、损失讲到解析解和小批量梯度下降，想弄懂背后的数学推导就看这篇。
- [Ordinary Least Squares](https://scikit-learn.org/stable/modules/linear_model.html#ordinary-least-squares)（英文）：官方文档讲 LinearRegression 的原理和用法，往下紧接着就是 Ridge 和 Lasso 两节。
- [Underfitting vs. Overfitting](https://scikit-learn.org/stable/auto_examples/model_selection/plot_underfitting_overfitting.html)（英文）：官方示例用不同次数的多项式拟合曲线，直观展示欠拟合和过拟合，和本章的例子几乎一样。
- [过拟合：L2 正则化](https://developers.google.com/machine-learning/crash-course/overfitting/regularization?hl=zh-cn)：解释为什么要惩罚大权重、正则化强度该怎么选，帮你理解 Ridge 背后的思路。
