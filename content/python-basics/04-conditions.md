---
title: 条件判断
---
# 条件判断

程序经常需要“看情况办事”：成绩够了就及格，余额不足就提示充值。这就要用到条件判断。

## 比较运算

比较的结果是布尔值 `True` 或 `False`：

| 运算符 | 含义 | 例子 |
| --- | --- | --- |
| `==` | 等于 | `3 == 3` → `True` |
| `!=` | 不等于 | `3 != 4` → `True` |
| `>` `<` | 大于、小于 | `5 > 2` → `True` |
| `>=` `<=` | 大于等于、小于等于 | `5 <= 5` → `True` |
| `in` | 是否包含 | `"a" in "cat"` → `True` |

```python try
print(3 == 3, 3 != 3, 10 > 7)
print("py" in "python", 5 in [1, 2, 3])
age = 25
print(18 <= age < 60)    # Python 支持连续比较
```

注意区分：`=` 是赋值，`==` 是比较是否相等。

## if / elif / else

```python try
score = 85

if score >= 90:
    print("优秀")
elif score >= 75:
    print("良好")
elif score >= 60:
    print("及格")
else:
    print("不及格")
print("评定结束")
```

要点：

- 条件后面必须有冒号 `:`；
- 条件成立时执行的语句要**缩进**；
- 从上到下依次判断，**只执行第一个成立的分支**，所以范围要从严到宽排列；
- `elif` 和 `else` 都可以省略。

## 逻辑运算

用 `and`（并且）、`or`（或者）、`not`（取反）组合多个条件：

```python try
age = 20
has_ticket = True
is_vip = False

if age >= 18 and has_ticket:
    print("可以入场")

if is_vip or age >= 65:
    print("免排队")
else:
    print("请排队")

if not has_ticket:
    print("请先购票")
```

| 表达式 | 何时为 True |
| --- | --- |
| `a and b` | a、b 都为真 |
| `a or b` | a、b 至少一个为真 |
| `not a` | a 为假 |

优先级：`not` > `and` > `or`。组合复杂时用括号让意图更清楚。

## 判断闰年

闰年规则：能被 4 整除但不能被 100 整除，或者能被 400 整除。

```python try
for year in [1900, 2000, 2023, 2024]:
    if (year % 4 == 0 and year % 100 != 0) or year % 400 == 0:
        print(year, "是闰年")
    else:
        print(year, "不是闰年")
```

## 真值判断

`if` 后面不一定是比较表达式，任何值都可以作为条件。空字符串、`0`、空列表、`None` 被当作假，其余为真：

```python try
name = ""
if name:
    print("你好，" + name)
else:
    print("名字为空")

items = [3, 5]
if items:
    print("列表里有", len(items), "个元素")
```

## 条件表达式

简单的二选一可以写成一行：`值1 if 条件 else 值2`。

```python try
age = 16
status = "成年" if age >= 18 else "未成年"
print(status)

x = -7
print("绝对值：", x if x >= 0 else -x)
```

## 嵌套判断

`if` 里面还可以再写 `if`。但嵌套太深会难以阅读，能用 `and` 合并的就合并：

```python try
temperature = 28
raining = False

if not raining:
    if temperature > 25:
        print("适合游泳")
    else:
        print("适合散步")
else:
    print("待在家里看书")
```

## 小结

- `==` 比较相等，`=` 是赋值；
- `if / elif / else` 只执行第一个成立的分支；
- `and`、`or`、`not` 组合条件；
- 空值（`0`、`""`、`[]`、`None`）在条件中为假。
