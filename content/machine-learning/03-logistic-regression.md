---
title: 逻辑回归与分类
---
# 逻辑回归与分类

名字里有“回归”，但**逻辑回归**（Logistic Regression）是一个**分类**模型。它简单、快速、可解释，是二分类问题的首选基线模型。

## 从分数到概率：Sigmoid

线性模型算出的分数 `z = w·x + b` 可以是任意实数，而分类需要的是 0~1 之间的概率。**Sigmoid 函数**正好完成这个转换：

`σ(z) = 1 / (1 + e^(-z))`

```python try
import numpy as np
import matplotlib.pyplot as plt


def sigmoid(z):
    return 1 / (1 + np.exp(-z))


for z in [-5, -1, 0, 1, 5]:
    print(f"z = {z:>2} → 概率 {sigmoid(z):.3f}")

z = np.linspace(-8, 8, 200)
plt.figure(figsize=(5, 3))
plt.plot(z, sigmoid(z))
plt.axhline(0.5, color="gray", ls="--")
plt.title("sigmoid")
plt.grid(alpha=0.3)
plt.show()
```

分数为 0 时概率是 0.5；分数越大，概率越接近 1。默认规则：**概率 ≥ 0.5 判为正类**。

逻辑回归用梯度下降最小化上一关学过的**二分类交叉熵**，学出 `w` 和 `b`。

## 乳腺癌诊断

sklearn 自带的**乳腺癌数据集**有 569 个样本、30 个特征（肿瘤细胞的半径、纹理等测量值），标签是良性（1）或恶性（0）。

```python try
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

data = load_breast_cancer()
X_train, X_test, y_train, y_test = train_test_split(
    data.data, data.target, test_size=0.25, random_state=0, stratify=data.target)

model = make_pipeline(StandardScaler(), LogisticRegression())
model.fit(X_train, y_train)
print("测试集准确率：", round(model.score(X_test, y_test), 3))
print("类别：", data.target_names)
```

这里先用 `StandardScaler` 把特征标准化，再交给逻辑回归。各特征的数值范围差别很大（有的不到 1，有的上千），标准化后梯度下降收敛得更快、更稳定。`stratify=y` 让训练集和测试集的类别比例保持一致。

## 预测概率

`predict` 给出类别，`predict_proba` 给出每个类别的概率：

```python try
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

data = load_breast_cancer()
X_train, X_test, y_train, y_test = train_test_split(
    data.data, data.target, test_size=0.25, random_state=0, stratify=data.target)
model = make_pipeline(StandardScaler(), LogisticRegression()).fit(X_train, y_train)

proba = model.predict_proba(X_test[:5])
for p, pred, true in zip(proba, model.predict(X_test[:5]), y_test[:5]):
    print(f"P(恶性) = {p[0]:.3f}  P(良性) = {p[1]:.3f}  预测 {pred}  实际 {true}")
```

概率比单纯的类别更有用。在医疗场景里，“漏诊恶性肿瘤”的代价远大于“误判良性为恶性”。我们可以**调整阈值**，比如只要 `P(恶性) > 0.2` 就建议复查，宁可多查也不漏诊。下一章“模型评估”会讲到怎么衡量这种取舍。

## 决策边界

只用两个特征时，可以把模型的“分界线”画出来。逻辑回归的决策边界是一条**直线**（高维时是一个平面），这也是它叫“线性分类器”的原因：

```python try
import numpy as np
import matplotlib.pyplot as plt
from sklearn.datasets import make_classification
from sklearn.linear_model import LogisticRegression

X, y = make_classification(n_samples=200, n_features=2, n_redundant=0,
                           n_clusters_per_class=1, class_sep=1.2, random_state=3)
model = LogisticRegression().fit(X, y)

xx, yy = np.meshgrid(np.linspace(X[:, 0].min() - 1, X[:, 0].max() + 1, 200),
                     np.linspace(X[:, 1].min() - 1, X[:, 1].max() + 1, 200))
proba = model.predict_proba(np.c_[xx.ravel(), yy.ravel()])[:, 1].reshape(xx.shape)

plt.figure(figsize=(5, 4))
plt.contourf(xx, yy, proba, levels=20, cmap="RdBu_r", alpha=0.6)
plt.contour(xx, yy, proba, levels=[0.5], colors="black")
plt.scatter(X[:, 0], X[:, 1], c=y, cmap="RdBu_r", edgecolor="white", s=20)
plt.title("Decision boundary (p = 0.5)")
plt.show()
```

背景颜色深浅表示概率，黑线就是概率等于 0.5 的决策边界。

## 多分类

逻辑回归也能处理多个类别：它为每个类别计算一个分数，再用 **Softmax** 转成概率。sklearn 会自动处理，用法完全一样：

```python try
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

iris = load_iris()
X_train, X_test, y_train, y_test = train_test_split(iris.data, iris.target, test_size=0.3, random_state=1)
model = LogisticRegression(max_iter=1000).fit(X_train, y_train)

print("准确率：", round(model.score(X_test, y_test), 3))
print("权重矩阵形状：", model.coef_.shape, "（3 个类别 × 4 个特征）")
p = model.predict_proba(X_test[:1])[0]
print("第一朵花的概率：", dict(zip(iris.target_names, p.round(3))))
```

## 小结

- 逻辑回归是分类模型：线性分数经过 Sigmoid 变成概率。
- `predict_proba` 输出概率，可以按业务需要调整判定阈值。
- 逻辑回归的决策边界是直线（平面），属于线性分类器。
- 特征范围差别大时，先用 `StandardScaler` 标准化。

## 扩展阅读

- [逻辑回归：使用 S 型函数计算概率](https://developers.google.com/machine-learning/crash-course/logistic-regression/sigmoid-function?hl=zh-cn)：Google 速成课程讲 Sigmoid 怎样把线性分数变成概率，后面几节还讲了对数损失和正则化。
- [Logistic regression](https://scikit-learn.org/stable/modules/linear_model.html#logistic-regression)（英文）：官方文档讲 LogisticRegression 的二分类和多分类形式、正则化参数 C 以及各种求解器。
- [动手学深度学习：softmax 回归](https://zh.d2l.ai/chapter_linear-classification/softmax-regression.html)：讲多分类时怎样用 Softmax 输出概率、用交叉熵训练，是本章“多分类”一节的延伸。
- [阈值和混淆矩阵](https://developers.google.com/machine-learning/crash-course/classification/thresholding?hl=zh-cn)：讲怎样根据业务代价调整分类阈值，正好衔接本章的阈值讨论和下一章的模型评估。
