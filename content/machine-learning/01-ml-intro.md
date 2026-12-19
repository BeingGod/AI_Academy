---
title: 机器学习概念与流程
---
# 机器学习概念与流程

传统编程是“人写规则，程序执行规则”。**机器学习**反过来：给程序大量**例子**，让它自己**从数据中学出规则**。

比如识别垃圾邮件：与其手写成百上千条“出现某某词就是垃圾邮件”的规则，不如给模型几万封已经标注好的邮件，让它自己总结规律。

## 基本术语

| 术语 | 含义 | 例子（预测房价） |
| --- | --- | --- |
| 样本 | 一条数据 | 一套房子 |
| 特征 | 描述样本的属性，通常记作 `X` | 面积、卧室数、房龄 |
| 标签 | 要预测的答案，通常记作 `y` | 成交价 |
| 模型 | 从特征映射到标签的函数 | `价格 = w₁·面积 + … + b` |
| 训练 | 用数据调整模型参数的过程 | 学出 `w` 和 `b` |
| 预测 | 用训练好的模型处理新样本 | 估计一套新房子的价格 |

## 机器学习的分类

- **监督学习**：数据带标签，学习从特征到标签的映射。
  - **回归**：标签是连续的数（房价、温度）。
  - **分类**：标签是类别（垃圾邮件/正常邮件、花的品种）。
- **无监督学习**：数据没有标签，让模型自己发现结构，例如**聚类**（把用户分成几群）、降维。
- **强化学习**：智能体在环境中试错，根据奖励学习策略，例如下棋、机器人控制。

本关主要学习监督学习，最后介绍一种无监督方法：KMeans 聚类。

## 认识 scikit-learn

**scikit-learn**（导入名 `sklearn`）是 Python 最流行的经典机器学习库。它最大的优点是**接口统一**：几乎所有模型都只用三个方法。

| 方法 | 作用 |
| --- | --- |
| `model.fit(X, y)` | 用训练数据训练模型 |
| `model.predict(X)` | 对新数据做预测 |
| `model.score(X, y)` | 评估模型（分类默认是准确率） |

先看看本关会反复用到的**鸢尾花数据集**：150 朵花，4 个特征（花萼长宽、花瓣长宽），3 个品种。

```python try
import pandas as pd  # as_frame=True 需要 pandas
from sklearn.datasets import load_iris

iris = load_iris(as_frame=True)
df = iris.frame
print(df.shape)
print(df.head())
print(iris.target_names)            # 3 个品种的名称
print(df["target"].value_counts())  # 每个品种 50 朵
```

## 第一个模型

机器学习的标准流程：**准备数据 → 划分训练集和测试集 → 训练 → 预测 → 评估**。

```python try
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = load_iris(return_X_y=True)

# 1. 划分：75% 用来训练，25% 留作“考试”
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0)
print("训练集：", X_train.shape, "测试集：", X_test.shape)

# 2. 训练
model = DecisionTreeClassifier(random_state=0)
model.fit(X_train, y_train)

# 3. 预测
pred = model.predict(X_test)
print("前 10 个预测：", pred[:10])
print("前 10 个答案：", y_test[:10])

# 4. 评估
print("测试集准确率：", model.score(X_test, y_test))
```

为什么要划分测试集？因为我们关心的是模型对**没见过的新数据**表现如何。如果用训练过的数据来考试，就像拿练习题原题考学生，分数会虚高。

## 换一个模型只改一行

因为接口统一，换模型非常容易：

```python try
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from sklearn.neighbors import KNeighborsClassifier
from sklearn.linear_model import LogisticRegression

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0)

for model in [DecisionTreeClassifier(random_state=0),
              KNeighborsClassifier(n_neighbors=5),
              LogisticRegression(max_iter=1000)]:
    model.fit(X_train, y_train)
    print(f"{type(model).__name__:<24} 准确率 {model.score(X_test, y_test):.3f}")
```

## 看看数据长什么样

动手建模前，先把数据画出来，往往能发现很多信息。只用花瓣的长和宽两个特征，三个品种就已经分得很开了：

```python try
import matplotlib.pyplot as plt
from sklearn.datasets import load_iris

iris = load_iris()
X, y = iris.data, iris.target
plt.figure(figsize=(5, 3.8))
for label, color in zip(range(3), ["#056de8", "#0f9d8a", "#f2711c"]):
    mask = y == label
    plt.scatter(X[mask, 2], X[mask, 3], s=18, color=color, label=iris.target_names[label])
plt.xlabel("petal length (cm)")
plt.ylabel("petal width (cm)")
plt.legend()
plt.show()
```

## 完整的项目流程

真实项目远不止 `fit` 和 `predict`：

1. **明确问题**：回归还是分类？用什么指标衡量好坏？
2. **获取与探索数据**：看分布、找缺失值和异常值（上一关的 Pandas 技能）。
3. **特征工程**：清洗、编码、缩放、构造新特征。
4. **选择模型并训练**。
5. **评估与调参**：交叉验证、对比多个模型。
6. **部署与监控**：上线后数据可能变化，模型需要定期更新。

后面几章会逐一学习这些环节，最后在关底挑战中完成一个端到端的分类项目。

## 小结

- 机器学习从数据中学出规则；监督学习分为回归和分类。
- 特征 `X`、标签 `y`；训练用 `fit`，预测用 `predict`，评估用 `score`。
- 一定要划分测试集，用模型没见过的数据评估。
- scikit-learn 接口统一，换模型只需改一行。

## 扩展阅读

- [什么是机器学习？](https://developers.google.com/machine-learning/intro-to-ml/what-is-ml?hl=zh-cn)：Google 机器学习入门课的第一讲，用通俗例子讲清监督学习、无监督学习和强化学习的区别。
- [监督式学习](https://developers.google.com/machine-learning/intro-to-ml/supervised?hl=zh-cn)：系统梳理数据、特征、标签、模型、训练和评估这些基本概念，正好和本章的术语表一一对应。
- [动手学深度学习：引言](https://zh.d2l.ai/chapter_introduction/index.html)：从生活中的例子讲起，介绍机器学习的关键组件和常见任务类型，帮你先建立整体印象。
- [Getting Started](https://scikit-learn.org/stable/getting_started.html)（英文）：scikit-learn 官方入门页，几分钟过一遍 fit/predict、流水线和模型评估，就是本章用的统一接口。
- [Toy datasets](https://scikit-learn.org/stable/datasets/toy_dataset.html)（英文）：官方介绍鸢尾花、葡萄酒、乳腺癌等自带数据集的来源和字段，本关的例子都会用到它们。
