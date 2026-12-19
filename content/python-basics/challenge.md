---
title: 成绩统计
timeout: 20
---
老师把一个班的期末成绩交给你，请用本关学到的变量、循环、条件和字典完成统计。

成绩已经保存在列表 `scores` 中。不要把答案直接写死——改动 `scores` 里的数字后，你的程序也应该算出正确结果。请计算出下面 4 个变量：

| 变量 | 含义 |
| --- | --- |
| `average` | 平均分，用 `round(..., 1)` 保留 1 位小数 |
| `highest` | 最高分 |
| `lowest` | 最低分 |
| `grades` | 各等级人数的字典，键是 `"A"`、`"B"`、`"C"`、`"D"`，5 个键都要有 |

等级规则：90 分及以上为 A，80–89 为 B，70–79 为 C，60–69 为 D，60 以下为 E（字典里同样要有 `"E"` 这个键）。

提示：先把 `grades` 初始化为 `{"A": 0, "B": 0, "C": 0, "D": 0, "E": 0}`，再用 `for` 循环逐个判断等级并计数。

```python starter
scores = [88, 92, 75, 60, 59, 100, 83, 71]

average = None
highest = None
lowest = None
grades = {}

# 在这里写代码

print("平均分：", average)
print("最高分：", highest, "最低分：", lowest)
print("等级分布：", grades)
```

```python test
assert average is not None, "average 还没有计算"
assert highest is not None and lowest is not None, "highest 和 lowest 还没有计算"
assert isinstance(grades, dict), "grades 应该是字典"
for key in "ABCDE":
    assert key in grades, f"grades 缺少键 {key!r}"
total = len(scores)
expect_avg = round(sum(scores) / total, 1)
assert average == expect_avg, f"平均分应为 {expect_avg}，你的结果是 {average}"
assert highest == max(scores), f"最高分应为 {max(scores)}，你的结果是 {highest}"
assert lowest == min(scores), f"最低分应为 {min(scores)}，你的结果是 {lowest}"
expect = {"A": 0, "B": 0, "C": 0, "D": 0, "E": 0}
for s in scores:
    if s >= 90:
        expect["A"] += 1
    elif s >= 80:
        expect["B"] += 1
    elif s >= 70:
        expect["C"] += 1
    elif s >= 60:
        expect["D"] += 1
    else:
        expect["E"] += 1
assert grades == expect, f"等级分布应为 {expect}，你的结果是 {grades}"
assert sum(grades.values()) == total, "所有等级人数之和应等于总人数"
print("✓ 全部测试通过")
```

```python solution
scores = [88, 92, 75, 60, 59, 100, 83, 71]

total = 0
highest = scores[0]
lowest = scores[0]
grades = {"A": 0, "B": 0, "C": 0, "D": 0, "E": 0}

for s in scores:
    total += s
    if s > highest:
        highest = s
    if s < lowest:
        lowest = s
    if s >= 90:
        grades["A"] += 1
    elif s >= 80:
        grades["B"] += 1
    elif s >= 70:
        grades["C"] += 1
    elif s >= 60:
        grades["D"] += 1
    else:
        grades["E"] += 1

average = round(total / len(scores), 1)

print("平均分：", average)
print("最高分：", highest, "最低分：", lowest)
print("等级分布：", grades)
```
