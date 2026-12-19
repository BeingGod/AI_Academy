---
title: 词频统计器
timeout: 20
---
统计词频是文本分析（以及大模型分词）的第一步。请实现一个 `WordCounter` 类：

| 成员 | 要求 |
| --- | --- |
| `WordCounter()` | 创建一个空的统计器 |
| `add(text)` | 把一段英文文本加入统计：转成小写，去掉 `,.!?;:"'` 这些标点，按空白切分成单词。可以多次调用，结果累加。返回 `self`，支持链式调用 |
| `count(word)` | 返回某个单词出现的次数（不区分大小写），没出现过返回 `0` |
| `total` | 属性（用 `@property`），所有单词的总数 |
| `top(n)` | 返回出现次数最多的 `n` 个单词，格式为 `[(单词, 次数), ...]`，次数从高到低；次数相同时按单词字母顺序。`n` 不是正整数时抛出 `ValueError` |

示例：

```python
wc = WordCounter().add("The cat and the dog.").add("THE end!")
wc.count("the")   # 3
wc.total          # 7
wc.top(2)         # [("the", 3), ("and", 1)]
```

提示：可以用 `collections.Counter` 保存计数，用 `sorted(..., key=lambda item: (-item[1], item[0]))` 实现排序规则。

```python starter
class WordCounter:
    def __init__(self):
        pass

    def add(self, text):
        pass

    def count(self, word):
        pass

    def top(self, n):
        pass


wc = WordCounter().add("The cat and the dog.").add("THE end!")
print(wc.count("the"), wc.top(2))
```

```python test
_wc = WordCounter()
assert _wc.add("Hello, world! Hello?") is _wc, "add() 应该返回 self"
assert _wc.count("hello") == 2, f"count('hello') 应为 2，实际是 {_wc.count('hello')}"
assert _wc.count("HELLO") == 2, "count() 应该不区分大小写"
assert _wc.count("python") == 0, "没出现过的单词应返回 0"
assert _wc.total == 3, f"total 应为 3，实际是 {_wc.total}"
_wc.add('Python; is "fun". World: python')
assert _wc.count("python") == 2, "多次 add() 的结果应该累加"
assert _wc.count("world") == 2, "标点符号应该被去掉"
assert _wc.total == 8, f"total 应为 8，实际是 {_wc.total}"
_expect = [("hello", 2), ("python", 2), ("world", 2), ("fun", 1)]
assert _wc.top(4) == _expect, f"top(4) 应为 {_expect}，实际是 {_wc.top(4)}"
assert _wc.top(1) == [("hello", 2)], "次数相同时应按字母顺序排列"
assert WordCounter().top(3) == [], "空统计器的 top() 应返回空列表"
for _bad in (0, -1, 1.5):
    try:
        _wc.top(_bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"top({_bad!r}) 应该抛出 ValueError")
_a, _b = WordCounter().add("a b"), WordCounter().add("a")
assert _a.count("a") == 1 and _b.total == 1, "不同的 WordCounter 对象之间不应共享数据"
print("✓ 全部测试通过")
```

```python solution
from collections import Counter


class WordCounter:
    PUNCTUATION = ",.!?;:\"'"

    def __init__(self):
        self.counts = Counter()

    def add(self, text):
        cleaned = text.lower()
        for mark in self.PUNCTUATION:
            cleaned = cleaned.replace(mark, " ")
        self.counts.update(cleaned.split())
        return self

    def count(self, word):
        return self.counts[word.lower()]

    @property
    def total(self):
        return sum(self.counts.values())

    def top(self, n):
        if not isinstance(n, int) or n <= 0:
            raise ValueError("n 必须是正整数")
        ranked = sorted(self.counts.items(), key=lambda item: (-item[1], item[0]))
        return ranked[:n]


wc = WordCounter().add("The cat and the dog.").add("THE end!")
print(wc.count("the"), wc.top(2))
```
