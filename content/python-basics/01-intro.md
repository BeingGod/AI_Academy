---
title: Python 简介
---
# Python 简介

Python 是一门简洁、易读、功能强大的编程语言。它是数据分析、机器学习和人工智能领域最常用的语言：NumPy、Pandas、scikit-learn、PyTorch，以及大量大模型和 Agent 框架，都以 Python 为主要接口。所以本站的学习路线从 Python 开始，一路走到机器学习、大模型和 Agent。

## 第一个 Python 程序

```python try
print("Hello, World!")
print("你好，Python！")
```

`print()` 是一个**函数**，作用是把括号里的内容输出到屏幕。文字要放在引号里，这样的一段文字叫作**字符串**。

点击上面的「尝试一下」，会打开在线运行页面：左边可以修改代码，右边显示运行结果。本站在浏览器里运行 Python（基于 Pyodide 技术），**不需要安装任何软件**。第一次运行要加载 Python 环境，需要几秒钟。

## print 的几种用法

```python try
print("我今年", 18, "岁")        # 多个内容用逗号分隔，输出时自动加空格
print(1 + 2)                     # 可以直接输出计算结果
print("a", "b", "c", sep="-")    # sep 指定分隔符
print("不换行", end="")          # end 指定结尾，默认是换行
print("，接着上一行")
```

## 缩进

Python 用**缩进**表示代码块，而不是其他语言常见的大括号 `{}`。同一个代码块里的语句必须缩进相同，惯例是 4 个空格：

```python try
age = 20
if age >= 18:
    print("已成年")
    print("可以投票")
print("这一行不在 if 代码块中")
```

缩进不一致会报 `IndentationError`。初学时如果看到这个错误，先检查空格是否对齐。

## 注释

注释是写给人看的说明，Python 运行时会忽略它们：

```python try
# 以井号开头的是单行注释
print("注释不会被执行")  # 注释也可以写在代码后面

"""
三引号字符串常被当作多行注释，
用来写较长的说明。
"""
```

## 读懂报错信息

写代码出错很正常。Python 的报错信息会告诉你**哪一行**、**什么类型**的错误。试着运行下面的代码：

```python try
# 预期报错：这段代码故意写错，用来演示报错信息
print("第一行正常")
print("第二行少了右引号)
```

`SyntaxError` 表示语法错误，这里是字符串缺少右引号。常见错误类型：

| 错误类型 | 含义 |
| --- | --- |
| `SyntaxError` | 语法写错了，如少了引号、冒号、括号 |
| `IndentationError` | 缩进不正确 |
| `NameError` | 用了一个没有定义的名字（常见于拼写错误） |
| `TypeError` | 类型不匹配，如把字符串和数字直接相加 |

## 本站怎么闯关

1. **读教程**：按顺序阅读本关各章节，每段代码都可以「尝试一下」，改一改再运行，是最快的学习方法。
2. **做章末练习**：每章末尾有几道小题，即时判分并给出解析。
3. **标记已学完**：读完一章点「标记为已学完」，记录进度并获得经验。
4. **闯关挑战**：读完本关全部章节后，参加闯关测验和编程挑战，通过就能拿到本关徽章、解锁下一关。

> 本站在浏览器中运行 Python，不支持 `input()` 读取键盘输入。需要输入的数据，我们直接写在代码里。

## 在自己电脑上安装 Python

学完本站内容后，建议在自己的电脑上安装 Python：到 Python 官网（python.org）下载 Python 3 安装包；安装完成后，在终端输入 `python3` 进入交互模式，或运行 `python3 hello.py` 执行脚本文件。也可以安装 Anaconda，它自带 NumPy、Pandas 等数据科学常用库。

## 扩展阅读

- [使用 Python 的解释器](https://docs.python.org/zh-cn/3/tutorial/interpreter.html)：官方教程讲怎么启动解释器、交互模式怎么用，以及源文件编码，适合刚装好 Python 时对照着试。
- [廖雪峰 Python 教程：安装Python](https://liaoxuefeng.com/books/python/install/index.html)：手把手演示在 Windows、macOS、Linux 上安装 Python，想在自己电脑上练习可以照着装。
- [廖雪峰 Python 教程：输入和输出](https://liaoxuefeng.com/books/python/first-program/input-output/index.html)：用简单例子讲 print 输出和 input 输入，是写出第一个交互小程序的好起点。
- [错误和异常：语法错误](https://docs.python.org/zh-cn/3/tutorial/errors.html#syntax-errors)：官方教程教你看懂 SyntaxError 和 Traceback 指向的位置，碰到报错不再慌。
- [PEP 8：缩进](https://peps.python.org/pep-0008/#indentation)（英文）：Python 官方代码风格指南，说明为什么统一用 4 个空格缩进，以及注释该怎么写。
