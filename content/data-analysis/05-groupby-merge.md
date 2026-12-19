---
title: 分组聚合与合并
---
# 分组聚合与合并

## groupby：分组统计

“每个班的平均分是多少？”“每个城市的销售额是多少？”这类问题都可以用 `groupby` 解决。它的思路是**拆分 → 应用 → 合并**：先按某列分组，再对每组计算，最后把结果拼起来。

```python try
import pandas as pd

df = pd.DataFrame({
    "class": ["1班", "2班", "1班", "2班", "1班", "3班"],
    "gender": ["男", "女", "女", "男", "男", "女"],
    "score": [88, 92, 75, 60, 95, 81],
})
print(df.groupby("class")["score"].mean())
print(df.groupby("class")["score"].count())
print(df.groupby(["class", "gender"])["score"].mean())
```

## agg：一次计算多个指标

```python try
import pandas as pd

df = pd.DataFrame({
    "class": ["1班", "2班", "1班", "2班", "1班", "3班"],
    "score": [88, 92, 75, 60, 95, 81],
})
summary = df.groupby("class")["score"].agg(["count", "mean", "max", "min"])
print(summary)

named = df.groupby("class").agg(人数=("score", "count"), 平均分=("score", "mean"))
print(named.round(1))
```

## value_counts 和数据透视表

```python try
import pandas as pd

sales = pd.DataFrame({
    "month": ["1月", "1月", "2月", "2月", "2月", "3月"],
    "product": ["A", "B", "A", "A", "B", "B"],
    "amount": [100, 200, 150, 50, 300, 250],
})
print(sales["product"].value_counts())

table = sales.pivot_table(index="month", columns="product", values="amount",
                          aggfunc="sum", fill_value=0)
print(table)
```

`pivot_table` 和 Excel 的数据透视表是同一个概念：行、列各按一个字段分组，格子里是聚合结果。

## merge：按键合并两张表

数据常分散在多张表里，比如“学生表”和“成绩表”。`merge` 按共同的列把它们连接起来，类似数据库的 JOIN：

```python try
import pandas as pd

students = pd.DataFrame({"sid": [1, 2, 3, 4], "name": ["张三", "李四", "王五", "赵六"]})
scores = pd.DataFrame({"sid": [1, 2, 2, 5], "course": ["数学", "数学", "英语", "数学"],
                       "score": [88, 92, 85, 70]})

print(pd.merge(students, scores, on="sid"))                # 内连接：两边都有的
print(pd.merge(students, scores, on="sid", how="left"))    # 左连接：保留所有学生
```

| `how` | 保留哪些行 |
| --- | --- |
| `"inner"`（默认） | 两张表都有的键 |
| `"left"` | 左表的所有键 |
| `"right"` | 右表的所有键 |
| `"outer"` | 两张表所有的键 |

没有匹配上的位置会填入 `NaN`。

## concat：上下拼接

结构相同的多张表（比如每个月一张），用 `concat` 拼接：

```python try
import pandas as pd

jan = pd.DataFrame({"product": ["A", "B"], "amount": [100, 200]})
feb = pd.DataFrame({"product": ["A", "C"], "amount": [150, 80]})
all_sales = pd.concat([jan.assign(month=1), feb.assign(month=2)], ignore_index=True)
print(all_sales)
print(all_sales.groupby("product")["amount"].sum().sort_values(ascending=False))
```

## 综合示例：鸢尾花各品种的特征

```python try
from sklearn.datasets import load_iris

iris = load_iris(as_frame=True)
df = iris.frame
df["species"] = iris.target_names[iris.target]
print(df.groupby("species")[["petal length (cm)", "petal width (cm)"]].mean().round(2))
```

可以看到三个品种的花瓣大小差别明显——这也是后面机器学习关卡中，模型能把它们区分开的原因。

## 小结

- `groupby(列)[列].聚合函数()` 分组统计，`agg` 一次算多个指标。
- `value_counts` 计数，`pivot_table` 生成透视表。
- `merge` 按键横向合并（注意 `how`），`concat` 纵向拼接。

## 扩展阅读

- [Pandas 分组操作（groupby）](https://www.runoob.com/pandas/pandas-groupby.html)：菜鸟教程中文版，用小例子讲 groupby 加聚合的基本用法，适合先快速建立直觉。
- [Group by: split-apply-combine](https://pandas.pydata.org/docs/user_guide/groupby.html)（英文）：官方分组指南，用“拆分—应用—合并”的思路讲 groupby 和 agg 的各种用法。
- [Merge, join, concatenate and compare](https://pandas.pydata.org/docs/user_guide/merging.html)（英文）：官方合并指南，配图讲清 merge 的 how 参数和 concat 的拼接方式。
- [Reshaping and pivot tables：pivot_table](https://pandas.pydata.org/docs/user_guide/reshaping.html#pivot-table)（英文）：官方透视表小节，演示用 pivot_table 把长表汇总成交叉统计表。
- [Comparison with SQL](https://pandas.pydata.org/docs/getting_started/comparison/comparison_with_sql.html)（英文）：把 GROUP BY、JOIN 等 SQL 语句一一翻译成 pandas 写法，会 SQL 的同学看这篇上手最快。
