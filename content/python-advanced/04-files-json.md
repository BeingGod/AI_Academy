---
title: 文件与 JSON
---
# 文件与 JSON

程序的数据要保存下来，最常见的办法是写进文件。本站的在线运行环境带有一个**内存中的虚拟文件系统**，可以正常读写文件，只是刷新页面后文件就会消失。

## 写文件

用 `open(文件名, 模式, encoding="utf-8")` 打开文件，配合 `with` 语句使用，代码块结束时会自动关闭文件：

```python try
with open("notes.txt", "w", encoding="utf-8") as f:
    f.write("第一行\n")
    f.write("第二行\n")
    f.writelines(["第三行\n", "第四行\n"])

print("写入完成")
print(open("notes.txt", encoding="utf-8").read())
```

常用模式：

| 模式 | 含义 |
| --- | --- |
| `"r"` | 读取（默认），文件不存在会报错 |
| `"w"` | 写入，会**清空**原有内容，文件不存在则创建 |
| `"a"` | 追加，写在原有内容后面 |
| `"rb"` / `"wb"` | 以二进制方式读写，用于图片等非文本文件 |

处理中文时请始终写上 `encoding="utf-8"`。

## 读文件

```python try
with open("data.txt", "w", encoding="utf-8") as f:
    f.write("张三,88\n李四,95\n王五,79\n")

with open("data.txt", encoding="utf-8") as f:
    content = f.read()            # 一次读出全部内容
print(repr(content))

with open("data.txt", encoding="utf-8") as f:
    for line in f:                # 逐行读取，适合大文件
        name, score = line.strip().split(",")
        print(name, int(score))
```

`line.strip()` 去掉行尾的换行符 `\n`，这是逐行处理文本时的常见写法。

## 文件和目录操作

```python try
import os
from pathlib import Path

Path("output").mkdir(exist_ok=True)
Path("output/a.txt").write_text("hello", encoding="utf-8")

print(os.path.exists("output/a.txt"))
print(Path("output/a.txt").read_text(encoding="utf-8"))
print([p.name for p in Path("output").iterdir()])
```

`pathlib.Path` 是处理路径的现代写法，比字符串拼接更不容易出错。

## JSON

**JSON** 是最常用的数据交换格式，网页接口、配置文件、大模型的工具调用都在用它。它和 Python 的字典、列表几乎一一对应。

```python try
import json

student = {"name": "张三", "age": 20, "courses": ["Python", "机器学习"], "graduated": False}

text = json.dumps(student, ensure_ascii=False, indent=2)   # 对象 → JSON 字符串
print(text)

data = json.loads('{"x": 1, "y": [true, null]}')          # JSON 字符串 → 对象
print(data, type(data))
```

注意 JSON 里的 `true`、`false`、`null` 对应 Python 的 `True`、`False`、`None`；JSON 的字符串必须用双引号。

### 读写 JSON 文件

```python try
import json

config = {"learning_rate": 0.01, "epochs": 10, "layers": [64, 32]}

with open("config.json", "w", encoding="utf-8") as f:
    json.dump(config, f, ensure_ascii=False, indent=2)

with open("config.json", encoding="utf-8") as f:
    loaded = json.load(f)

print(loaded["layers"], loaded == config)
```

`dumps/loads` 处理字符串，`dump/load`（没有 s）直接处理文件。

## CSV 文件

表格数据常保存为 CSV（逗号分隔）。标准库 `csv` 可以处理引号、逗号等细节；后面的“数据处理”关卡会用 Pandas 更方便地读写它。

```python try
import csv

with open("scores.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f)
    writer.writerow(["姓名", "分数"])
    writer.writerows([["张三", 88], ["李四", 95]])

with open("scores.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        print(row)
```

## 小结

- 用 `with open(...) as f` 读写文件，记得写 `encoding="utf-8"`。
- `"w"` 覆盖、`"a"` 追加、`"r"` 读取。
- `json.dumps/loads` 在对象和字符串之间转换，`json.dump/load` 直接读写文件。

## 扩展阅读

- [输入与输出：读写文件](https://docs.python.org/zh-cn/3/tutorial/inputoutput.html#reading-and-writing-files)：官方教程讲 open 的模式、with 语句以及 read、readline、write 等文件方法。
- [输入与输出：使用 json 保存结构化数据](https://docs.python.org/zh-cn/3/tutorial/inputoutput.html#saving-structured-data-with-json)：简短介绍 json.dumps、dump 和 load 怎样在 Python 对象和 JSON 之间转换。
- [pathlib --- 面向对象的文件系统路径](https://docs.python.org/zh-cn/3/library/pathlib.html)：Path 对象的完整参考，拼路径、判断文件是否存在、遍历目录都有现成方法。
- [csv --- CSV 文件读写](https://docs.python.org/zh-cn/3/library/csv.html)：csv.reader、DictReader、writer 的官方文档，讲了为什么打开文件时要加 newline=""。
- [廖雪峰 Python 教程：文件读写](https://liaoxuefeng.com/books/python/io/file/index.html)：讲读文件、写文件、编码和二进制文件，以及忘记关闭文件会带来什么问题。
