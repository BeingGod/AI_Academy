---
title: 变量与数据类型
---
# 变量与数据类型

## 变量

变量就像一个贴了名字的盒子，用来保存数据。Python 中变量**不需要声明类型**，用 `=` 赋值即可创建：

```python try
name = "小明"
age = 18
height = 1.75
is_student = True

print(name, age, height, is_student)
age = age + 1          # 变量的值可以改变
print("明年", age, "岁")
```

注意 `=` 是**赋值**，不是数学上的“等于”：`age = age + 1` 的意思是“把 age 当前的值加 1，再存回 age”。

### 命名规则

- 只能包含字母、数字、下划线，**不能以数字开头**；
- 区分大小写：`Age` 和 `age` 是两个变量；
- 不能使用 Python 的关键字，如 `if`、`for`、`class`；
- 推荐使用小写字母加下划线的写法，如 `student_name`、`total_score`，名字要能说明用途。

## 基本数据类型

| 类型 | 说明 | 例子 |
| --- | --- | --- |
| `int` | 整数，大小没有上限 | `42`、`-7`、`10**20` |
| `float` | 浮点数（小数） | `3.14`、`2e10`、`-0.5` |
| `str` | 字符串 | `"hello"`、`'你好'` |
| `bool` | 布尔值 | `True`、`False` |
| `NoneType` | 空值 | `None` |

用 `type()` 查看一个值的类型：

```python try
print(type(42))
print(type(3.14))
print(type("hi"))
print(type(True))
print(type(None))
```

## 数字运算

```python try
print(7 + 2, 7 - 2, 7 * 2)
print(7 / 2)     # 除法，结果总是浮点数：3.5
print(7 // 2)    # 整除（向下取整）：3
print(7 % 2)     # 取余：1
print(2 ** 10)   # 幂：1024
print(-7 // 2)   # 向下取整，所以是 -4
```

运算优先级与数学相同：先乘方，再乘除，后加减；拿不准时就加括号。

```python try
print(2 + 3 * 4)       # 14
print((2 + 3) * 4)     # 20
print(round(3.14159, 2), abs(-5), max(3, 9, 4), min(3, 9, 4))
```

### 浮点数的精度

计算机用二进制存储小数，有些小数无法精确表示：

```python try
print(0.1 + 0.2)
print(0.1 + 0.2 == 0.3)
print(round(0.1 + 0.2, 2) == 0.3)
```

所以比较两个浮点数时，不要直接用 `==`，而是看它们的差是否足够小，或者先 `round()` 再比较。

## 复合赋值

```python try
score = 10
score += 5     # 等价于 score = score + 5
score -= 3
score *= 2
print(score)   # 24

a, b = 1, 2    # 同时给多个变量赋值
a, b = b, a    # 交换两个变量的值
print(a, b)
```

## 类型转换

不同类型的值不能随便混用，比如字符串不能直接和数字相加。需要时用 `int()`、`float()`、`str()`、`bool()` 进行转换：

```python try
age = 18
# print("我今年" + age + "岁")   # 会报 TypeError
print("我今年" + str(age) + "岁")

price = float("9.9")
count = int("3")
print(price * count)

print(int(3.99))       # 直接截断小数部分：3
print(bool(0), bool(""), bool("0"), bool([]))
```

`bool()` 转换规则：`0`、`0.0`、空字符串 `""`、空列表 `[]`、`None` 为 `False`，其余基本都是 `True`。注意字符串 `"0"` 不是空串，所以是 `True`。

## 小结

- 用 `=` 给变量赋值，变量的类型由值决定；
- 常用类型：`int`、`float`、`str`、`bool`、`None`；
- `/` 结果是浮点数，`//` 是整除，`%` 是取余，`**` 是乘方；
- 不同类型混用前，先用 `int()`、`str()` 等转换。

## 扩展阅读

- [Python 速览：数字](https://docs.python.org/zh-cn/3/tutorial/introduction.html#numbers)：官方教程用交互式例子讲加减乘除、整除、取余、乘方和变量赋值，边看边敲最有效。
- [内置类型：数字类型 int、float、complex](https://docs.python.org/zh-cn/3/builtins/stdtypes.html#numeric-types-int-float-complex)：官方参考列出数字类型支持的全部运算和类型转换规则，遇到细节疑问时来这里查。
- [浮点算术：问题和限制](https://docs.python.org/zh-cn/3/tutorial/floatingpoint.html)：解释 0.1 + 0.2 为什么不等于 0.3，以及该怎么正确比较和舍入浮点数。
- [廖雪峰 Python 教程：数据类型和变量](https://liaoxuefeng.com/books/python/basic/data-types/index.html)：从整数、浮点数、字符串、布尔值讲到变量和常量，讲法通俗，适合巩固本章内容。
