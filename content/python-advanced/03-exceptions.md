---
title: 异常处理
---
# 异常处理

程序运行时出错，Python 会抛出**异常**（exception）。如果不处理，程序就会停止并打印错误信息。

## 常见的异常

```python try
# 预期报错：把下面几行逐个取消注释，看看各是什么错误
numbers = [1, 2, 3]
print(numbers[5])          # IndexError：下标越界
# int("abc")               # ValueError：值不合法
# 10 / 0                   # ZeroDivisionError：除以零
# {"a": 1}["b"]            # KeyError：字典里没有这个键
# "1" + 1                  # TypeError：类型不匹配
```

读错误信息时，先看**最后一行**：它写明了异常类型和原因；再往上看，可以找到出错的行号。

## try / except

把可能出错的代码放进 `try`，在 `except` 里处理错误，程序就不会中断：

```python try
def to_int(text):
    try:
        return int(text)
    except ValueError:
        print(f"“{text}”不是整数，按 0 处理")
        return 0

print(to_int("42"))
print(to_int("四十二"))
```

## 捕获多种异常

```python try
def safe_divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        print("除数不能为 0")
    except TypeError as e:          # as e 拿到异常对象
        print("类型错误：", e)
    return None

print(safe_divide(10, 2))
safe_divide(1, 0)
safe_divide("1", 2)
```

`except (ValueError, TypeError):` 可以用一个分支处理多种异常。不要只写一个光秃秃的 `except:`，它会把所有错误都吞掉，让 bug 很难被发现。

## else 和 finally

- `else`：`try` 中**没有**出错时执行。
- `finally`：无论是否出错**都会**执行，常用于释放资源。

```python try
for text in ["8", "x"]:
    try:
        n = int(text)
    except ValueError:
        print(text, "→ 转换失败")
    else:
        print(text, "→ 转换成功：", n)
    finally:
        print("本轮结束")
```

## 主动抛出异常

参数不合法时，可以用 `raise` 主动抛出异常，让调用者知道出了问题：

```python try
def set_score(score):
    if not 0 <= score <= 100:
        raise ValueError(f"分数必须在 0~100 之间，收到 {score}")
    return score

print(set_score(95))
try:
    set_score(120)
except ValueError as e:
    print("出错了：", e)
```

## assert 断言

`assert 条件, "说明"` 在条件为假时抛出 `AssertionError`，常用于检查“本应成立”的假设。本站的编程挑战就是用 `assert` 来判定你的代码是否正确的。

```python try
def average(values):
    assert len(values) > 0, "列表不能为空"
    return sum(values) / len(values)

print(average([1, 2, 3]))
try:
    average([])
except AssertionError as e:
    print("断言失败：", e)
```

## 小结

- 先读错误信息的最后一行，确定异常类型。
- `try/except` 捕获并处理异常，尽量写明具体的异常类型。
- `else` 在没出错时执行，`finally` 总会执行。
- 用 `raise` 主动报告错误，用 `assert` 检查假设。

## 扩展阅读

- [错误和异常：异常的处理](https://docs.python.org/zh-cn/3/tutorial/errors.html#handling-exceptions)：官方教程讲 try / except / else 的执行流程和捕获多种异常的写法。
- [错误和异常：触发异常](https://docs.python.org/zh-cn/3/tutorial/errors.html#raising-exceptions)：讲怎样用 raise 主动抛出异常，后面几节还介绍了 finally 和自定义异常。
- [内置异常：具体异常](https://docs.python.org/zh-cn/3/builtins/exceptions.html#concrete-exceptions)：ValueError、KeyError、TypeError 等内置异常的官方说明，看到陌生的报错名可来这里查。
- [简单语句：assert 语句](https://docs.python.org/zh-cn/3/reference/simple_stmts.html#the-assert-statement)：语言参考对 assert 的定义，说明它在 -O 优化模式下会被跳过，所以不能拿来校验用户输入。
- [廖雪峰 Python 教程：错误处理](https://liaoxuefeng.com/books/python/error-debug-test/error/index.html)：通俗讲解 try 机制、异常的继承关系、调用栈和记录错误，例子贴近实战。
