---
title: 字符串
---
# 字符串

字符串（`str`）是一串字符，用单引号或双引号括起来，两者没有区别。字符串里本身有引号时，换另一种引号包起来即可。

```python try
s1 = "Hello"
s2 = '你好'
s3 = "It's OK"
s4 = """可以
跨越多行"""
print(s1, s2, s3)
print(s4)
```

## 转义字符

反斜杠 `\` 用来表示一些特殊字符：

| 写法 | 含义 |
| --- | --- |
| `\n` | 换行 |
| `\t` | 制表符（Tab） |
| `\\` | 反斜杠本身 |
| `\"` | 双引号 |

```python try
print("第一行\n第二行")
print("姓名\t成绩")
print("路径 C:\\Users")
print(r"原始字符串不转义：C:\new\table")
```

## 索引与切片

字符串中的每个字符都有编号（索引），**从 0 开始**；负数索引从末尾倒数，`-1` 是最后一个字符。

```text
 字符:  P   y   t   h   o   n
 索引:  0   1   2   3   4   5
 负索引: -6  -5  -4  -3  -2  -1
```

```python try
s = "Python"
print(s[0], s[5], s[-1])
print(s[0:2])     # 切片 [开始, 结束)，不含结束位置："Py"
print(s[2:])      # 从索引 2 到末尾："thon"
print(s[:3])      # 从开头到索引 3（不含）："Pyt"
print(s[::2])     # 步长为 2："Pto"
print(s[::-1])    # 步长为 -1，反转字符串："nohtyP"
print(len(s))     # 长度：6
```

字符串是**不可变**的：不能用 `s[0] = "J"` 修改其中的字符，只能生成一个新字符串。

## 拼接与重复

```python try
first = "Hello"
second = "World"
print(first + ", " + second + "!")
print("=" * 20)
print("ab" * 3)
```

## 常用方法

```python try
s = "  Hello, Python World  "
print(s.strip())               # 去掉两端空白
print(s.lower(), s.upper())    # 转小写 / 大写
print(s.replace("World", "AI"))
print(s.count("o"))            # 出现次数
print(s.find("Python"))        # 第一次出现的位置，找不到返回 -1
print("Python" in s)           # 是否包含

csv = "张三,李四,王五"
names = csv.split(",")         # 按逗号切分成列表
print(names)
print(" / ".join(names))       # 用指定字符串把列表连接起来

print("data.csv".endswith(".csv"), "2024".isdigit())
```

| 方法 | 作用 |
| --- | --- |
| `strip()` / `lstrip()` / `rstrip()` | 去除两端 / 左端 / 右端空白 |
| `lower()` / `upper()` / `title()` | 大小写转换 |
| `replace(a, b)` | 把 a 替换成 b |
| `split(sep)` | 按分隔符切分，返回列表 |
| `sep.join(list)` | 用 sep 连接列表中的字符串 |
| `find(x)` / `count(x)` | 查找位置 / 统计次数 |
| `startswith(x)` / `endswith(x)` | 是否以 x 开头 / 结尾 |
| `isdigit()` / `isalpha()` | 是否全是数字 / 字母 |

这些方法都**返回新字符串**，原字符串不变。

## f-string 格式化

在字符串前加 `f`，就可以在 `{}` 中直接写变量或表达式，这是最推荐的格式化方式：

```python try
name = "小红"
score = 92.456
rank = 3
print(f"{name} 的成绩是 {score} 分")
print(f"保留两位小数：{score:.2f}")
print(f"第 {rank} 名，满分差 {100 - score:.1f} 分")
print(f"百分比：{0.875:.1%}")
print(f"[{name:>6}] [{name:<6}] [{rank:03d}]")   # 右对齐、左对齐、补零
```

常用格式：`.2f` 保留两位小数，`.1%` 百分比，`>6` 右对齐占 6 格，`03d` 整数补零到 3 位。

## 小结

- 索引从 0 开始，`-1` 表示最后一个；切片 `s[a:b]` 包含 a、不包含 b；
- 字符串不可变，方法都返回新字符串；
- `split()` 和 `join()` 是一对：一个拆分，一个连接；
- 用 f-string 拼接变量和控制格式。

## 扩展阅读

- [Python 速览：文本](https://docs.python.org/zh-cn/3/tutorial/introduction.html#text)：官方教程讲引号、转义字符、索引和切片，配有直观的下标示意图，帮你记清切片边界。
- [内置类型：字符串的方法](https://docs.python.org/zh-cn/3/builtins/stdtypes.html#string-methods)：split、join、strip、replace 等字符串方法的完整清单和说明，写代码时随手查。
- [输入与输出：格式化字符串字面值](https://docs.python.org/zh-cn/3/tutorial/inputoutput.html#formatted-string-literals)：讲 f-string 的写法，以及保留小数、对齐宽度等格式说明符的用法。
- [廖雪峰 Python 教程：字符串和编码](https://liaoxuefeng.com/books/python/basic/string-encoding/index.html)：从 ASCII、Unicode 讲到 UTF-8，弄明白中文乱码从哪来，顺带复习字符串格式化。
