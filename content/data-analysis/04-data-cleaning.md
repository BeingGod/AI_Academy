---
title: 数据清洗
---
# 数据清洗

真实世界的数据总是“脏”的：有缺失值、重复记录、格式不统一、离谱的异常值。数据科学家常说，他们 80% 的时间都花在清洗数据上。

## 发现缺失值

Pandas 用 `NaN`（Not a Number）表示缺失值：

```python try
import numpy as np
import pandas as pd

df = pd.DataFrame({
    "name": ["张三", "李四", "王五", "赵六", "钱七"],
    "age": [20, np.nan, 22, 21, np.nan],
    "city": ["上海", "北京", None, "上海", "广州"],
    "score": [88, 92, 75, np.nan, 81],
})
print(df)
print(df.isna())
print(df.isna().sum())          # 每列缺失多少个
```

## 处理缺失值

两种基本思路：**删掉**或者**填补**。

```python try
import numpy as np
import pandas as pd

df = pd.DataFrame({
    "age": [20, np.nan, 22, 21, np.nan],
    "city": ["上海", "北京", None, "上海", "广州"],
    "score": [88, 92, 75, np.nan, 81],
})
print(df.dropna())                         # 删除含缺失值的行
print(df.dropna(subset=["score"]))         # 只看 score 列

filled = df.copy()
filled["age"] = filled["age"].fillna(filled["age"].mean())     # 用平均值填补
filled["city"] = filled["city"].fillna("未知")
filled["score"] = filled["score"].fillna(filled["score"].median())
print(filled)
```

数据多时删除影响不大；数据少时更常用平均值、中位数或众数填补。

## 重复值

```python try
import pandas as pd

df = pd.DataFrame({
    "id": [1, 2, 2, 3, 4, 4],
    "name": ["张三", "李四", "李四", "王五", "赵六", "赵六"],
})
print(df.duplicated())
print(df.drop_duplicates())
print(df.drop_duplicates(subset=["id"], keep="last"))
```

## 统一格式和类型

```python try
import pandas as pd

df = pd.DataFrame({
    "name": [" 张三", "李四 ", "王五"],
    "gender": ["男", "M", "male"],
    "price": ["¥12.5", "¥8", "¥20.0"],
    "date": ["2024-09-01", "2024-09-15", "2024-10-03"],
})
df["name"] = df["name"].str.strip()                            # 去掉空格
df["gender"] = df["gender"].replace({"M": "男", "male": "男"})   # 统一取值
df["price"] = df["price"].str.replace("¥", "").astype(float)    # 字符串 → 数字
df["date"] = pd.to_datetime(df["date"])
print(df)
print(df.dtypes)
print(df["date"].dt.month)
```

`.str` 让整列字符串一起调用字符串方法，`.dt` 对日期列做同样的事。

## 异常值

用常识或统计方法发现不合理的数据。下面用“四分位距（IQR）”规则找出异常值：

```python try
import pandas as pd

ages = pd.Series([18, 20, 21, 19, 22, 20, 150, 21, -3])
q1, q3 = ages.quantile(0.25), ages.quantile(0.75)
iqr = q3 - q1
low, high = q1 - 1.5 * iqr, q3 + 1.5 * iqr
print(f"合理范围：{low} ~ {high}")
print("异常值：", ages[(ages < low) | (ages > high)].tolist())
print("清洗后：", ages[ages.between(low, high)].tolist())
```

## 一个清洗流程

```python try
import numpy as np
import pandas as pd

raw = pd.DataFrame({
    "name": ["张三", "李四", "李四", "王五", " 赵六", "钱七"],
    "age": ["20", "21", "21", None, "19", "200"],
    "score": [88, 92, 92, 75, np.nan, 81],
})

df = raw.drop_duplicates().copy()
df["name"] = df["name"].str.strip()
df["age"] = pd.to_numeric(df["age"])
df = df[df["age"].isna() | df["age"].between(0, 120)]
df["age"] = df["age"].fillna(df["age"].median())
df["score"] = df["score"].fillna(df["score"].mean())
print(df.reset_index(drop=True))
```

## 小结

- `isna().sum()` 统计缺失值；`dropna` 删除，`fillna` 填补。
- `drop_duplicates` 去重。
- `.str`、`replace`、`astype`、`to_datetime` 统一格式和类型。
- 用常识或 IQR 规则识别异常值。

## 扩展阅读

- [Pandas 数据清洗](https://www.runoob.com/pandas/pandas-cleaning.html)：菜鸟教程中文版，覆盖空值、格式错误、错误数据和重复数据的处理，和本章流程很接近。
- [Working with missing data](https://pandas.pydata.org/docs/user_guide/missing_data.html)（英文）：官方缺失值指南，详细讲 isna、dropna、fillna 和插值，想深入了解缺失值就看这篇。
- [Working with text data](https://pandas.pydata.org/docs/user_guide/text.html)（英文）：官方 `.str` 字符串方法指南，去空格、大小写转换、替换等统一格式的操作都在这里。
- [pandas.DataFrame.drop_duplicates](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.drop_duplicates.html)（英文）：去重函数的官方文档，说明 subset 和 keep 参数怎么控制按哪些列去重、保留哪一条。
- [数值数据：初始步骤](https://developers.google.com/machine-learning/crash-course/numerical-data/first-steps?hl=zh-cn)：Google 机器学习速成课程，讲建模前如何用统计量和图表检查数据、发现离群值。
