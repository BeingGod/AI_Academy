---
title: 模型评估
---
# 模型评估

“模型准确率 99%”听起来很厉害，但如果 99% 的邮件本来就是正常邮件，一个永远回答“正常”的模型也能拿到 99%。**怎么评估模型**，和怎么训练模型一样重要。

## 训练集、验证集、测试集

- **训练集**：用来训练模型。
- **验证集**：用来比较不同模型、调超参数。
- **测试集**：最后只用一次，评估最终模型。

为什么不能用测试集调参？因为反复根据测试集的分数调整，模型就间接“看过”了测试集，分数会偏乐观。

## 交叉验证

数据不多时，只划一次验证集，结果受划分的运气影响很大。**K 折交叉验证**把数据分成 K 份，轮流用其中 1 份验证、其余 K-1 份训练，最后取平均：

```python try
from sklearn.datasets import load_wine
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_wine(return_X_y=True)
model = make_pipeline(StandardScaler(), LogisticRegression())

for seed in range(4):
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=seed)
    print(f"划分 {seed}：准确率 {model.fit(X_tr, y_tr).score(X_te, y_te):.3f}")

scores = cross_val_score(model, X, y, cv=5)
print("5 折交叉验证：", scores.round(3))
print(f"平均 {scores.mean():.3f} ± {scores.std():.3f}")
```

## 混淆矩阵

对二分类，把预测结果分成四种情况：

| | 预测为正 | 预测为负 |
| --- | --- | --- |
| **实际为正** | 真正例 TP | 假负例 FN（漏报） |
| **实际为负** | 假正例 FP（误报） | 真负例 TN |

由此得到几个关键指标：

- **准确率** Accuracy = (TP + TN) / 全部：整体答对的比例。
- **精确率** Precision = TP / (TP + FP)：预测为正的里面，有多少真的是正。“报警准不准”。
- **召回率** Recall = TP / (TP + FN)：真正的正例里，找出了多少。“漏没漏”。
- **F1** = 精确率和召回率的调和平均，兼顾两者。

```python try
import numpy as np
from sklearn.metrics import confusion_matrix, accuracy_score, precision_score, recall_score, f1_score

y_true = np.array([1, 1, 1, 1, 0, 0, 0, 0, 0, 0])
y_pred = np.array([1, 1, 1, 0, 1, 0, 0, 0, 0, 0])

print(confusion_matrix(y_true, y_pred))     # 行是实际，列是预测；类别按 0、1 排列
print("准确率", accuracy_score(y_true, y_pred))
print("精确率", precision_score(y_true, y_pred))   # 3 / (3 + 1)
print("召回率", recall_score(y_true, y_pred))      # 3 / (3 + 1)
print("F1    ", f1_score(y_true, y_pred))
```

## 类别不平衡时，准确率会骗人

```python try
import numpy as np
from sklearn.metrics import accuracy_score, recall_score

rng = np.random.default_rng(0)
y_true = (rng.random(1000) < 0.02).astype(int)     # 只有约 2% 是欺诈交易
lazy = np.zeros(1000, dtype=int)                   # 偷懒模型：永远预测“正常”

print("欺诈交易数：", y_true.sum())
print("偷懒模型准确率：", accuracy_score(y_true, lazy))
print("偷懒模型召回率：", recall_score(y_true, lazy))
```

准确率高达 98%，却一笔欺诈都没抓到。类别不平衡时，要看**精确率、召回率、F1**。

## 精确率与召回率的取舍

分类模型输出的是概率，阈值调低，会抓到更多正例（召回率升），但误报也会增多（精确率降）：

```python try
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_breast_cancer(return_X_y=True)
y = 1 - y                       # 把“恶性”记为 1（正类），更符合“找出病人”的习惯
X_tr, X_te, y_tr, y_te = train_test_split(X, y, random_state=0, stratify=y)
model = make_pipeline(StandardScaler(), LogisticRegression()).fit(X_tr, y_tr)
p = model.predict_proba(X_te)[:, 1]

for threshold in [0.9, 0.5, 0.2, 0.05]:
    pred = (p >= threshold).astype(int)
    print(f"阈值 {threshold:<4} 精确率 {precision_score(y_te, pred):.3f}  召回率 {recall_score(y_te, pred):.3f}")
```

癌症筛查更看重召回率（别漏诊），垃圾邮件过滤更看重精确率（别把重要邮件当垃圾）。选哪个指标，取决于业务中哪种错误代价更大。

## 过拟合与欠拟合

- **欠拟合**：模型太简单，训练集和测试集都差。
- **过拟合**：模型太复杂，训练集很好，测试集差，等于“死记硬背”。

画出模型复杂度与分数的关系，就能看到最合适的位置：

```python try
import matplotlib.pyplot as plt
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import validation_curve
from sklearn.tree import DecisionTreeClassifier

X, y = load_breast_cancer(return_X_y=True)
depths = range(1, 13)
train_scores, valid_scores = validation_curve(
    DecisionTreeClassifier(random_state=0), X, y, param_name="max_depth", param_range=depths, cv=5)

plt.figure(figsize=(5.5, 3.5))
plt.plot(depths, train_scores.mean(axis=1), "o-", label="train")
plt.plot(depths, valid_scores.mean(axis=1), "o-", label="validation")
plt.xlabel("max_depth")
plt.ylabel("accuracy")
plt.legend()
plt.grid(alpha=0.3)
plt.show()
```

训练分数随深度一直上升，验证分数却先升后平甚至下降，两条曲线拉开的地方就是过拟合。应对过拟合的办法：更多数据、更简单的模型、正则化、限制树深度等。

## 网格搜索调参

`GridSearchCV` 自动尝试所有参数组合，用交叉验证挑出最好的：

```python try
from sklearn.datasets import load_wine
from sklearn.model_selection import GridSearchCV, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_wine(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)

pipe = make_pipeline(StandardScaler(), KNeighborsClassifier())
grid = GridSearchCV(pipe, {"kneighborsclassifier__n_neighbors": [1, 3, 5, 7, 11, 15],
                           "kneighborsclassifier__weights": ["uniform", "distance"]}, cv=5)
grid.fit(X_train, y_train)
print("最佳参数：", grid.best_params_)
print("交叉验证分数：", round(grid.best_score_, 3))
print("测试集分数：", round(grid.score(X_test, y_test), 3))
```

注意：调参只在训练集上进行（内部用交叉验证），测试集留到最后只用一次。

## 小结

- 训练集训练、验证集（或交叉验证）调参、测试集最终评估。
- 混淆矩阵 → 准确率、精确率、召回率、F1；类别不平衡时别只看准确率。
- 调整概率阈值可以在精确率和召回率之间取舍。
- 训练分数高、验证分数低是过拟合；用 `GridSearchCV` 自动调参。

## 扩展阅读

- [数据集、泛化和过拟合](https://developers.google.com/machine-learning/crash-course/overfitting?hl=zh-cn)：Google 速成课程讲训练集、验证集、测试集怎么划分以及过拟合的成因，适合配合本章开头阅读。
- [Cross-validation: evaluating estimator performance](https://scikit-learn.org/stable/modules/cross_validation.html)（英文）：官方文档讲 K 折交叉验证的原理和 cross_val_score 的用法，还配有直观的划分示意图。
- [分类：准确率、召回率、精确率和相关指标](https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall?hl=zh-cn)：用直观的例子解释几种指标的含义和适用场景，特别讲了类别不平衡时该看哪个指标。
- [Validation curves](https://scikit-learn.org/stable/modules/learning_curve.html#validation-curve)（英文）：官方文档讲验证曲线和学习曲线，教你从图上判断模型是过拟合还是欠拟合。
- [Tuning the hyper-parameters of an estimator](https://scikit-learn.org/stable/modules/grid_search.html)（英文）：官方文档介绍 GridSearchCV、RandomizedSearchCV 等调参工具的用法和注意事项。
