---
title: 工具调用
---
# 工具调用

大模型只能输出文字。它之所以能“查天气”“运行代码”“发邮件”，是因为有**工具调用**（tool calling，也叫 function calling）：模型输出一个**结构化的调用请求**，由程序去真正执行，再把结果交还给模型。

**模型从不自己执行工具**，它只是“说出”想调用什么、参数是什么。执行权始终在程序手里，这一点对安全非常重要。

## 一次工具调用的完整过程

```text
① 程序 → 模型：用户的问题 + 可用工具的说明书（名称、用途、参数格式）
② 模型 → 程序：{"name": "get_weather", "arguments": {"city": "上海"}}      ← 只是一段文字
③ 程序：检查参数，执行 get_weather("上海")，得到 "小雨，18℃"
④ 程序 → 模型：把结果作为一条 tool 消息发回去
⑤ 模型 → 程序：“上海今天有小雨，出门记得带伞。”（或者继续调用其他工具）
```

上一章 ReAct 用正则表达式从文字里解析 `Action: 工具名[参数]`，容易出错。现在的模型都经过专门训练，能按照规定的 JSON 格式输出工具调用，程序直接解析即可。

## 给模型看的“工具说明书”

模型要正确使用工具，必须知道有哪些工具、每个工具做什么、需要什么参数。这份说明书通常用 **JSON Schema** 描述。

手写说明书很繁琐，下面写一个装饰器，从函数的**类型注解**和**文档字符串**自动生成（第 2 关学过装饰器和类型提示）：

```python try
import inspect
import json

TOOLS = {}
TYPE_NAMES = {str: "string", int: "integer", float: "number", bool: "boolean"}


def tool(func):
    """装饰器：登记工具，并根据函数签名生成说明书"""
    params = inspect.signature(func).parameters
    func.schema = {
        "name": func.__name__,
        "description": inspect.getdoc(func),
        "parameters": {
            "type": "object",
            "properties": {name: {"type": TYPE_NAMES[p.annotation]} for name, p in params.items()},
            "required": [name for name, p in params.items() if p.default is inspect.Parameter.empty],
        },
    }
    TOOLS[func.__name__] = func
    return func


@tool
def get_weather(city: str) -> str:
    """查询某个城市今天的天气。"""
    return {"上海": "小雨，18℃", "北京": "晴，22℃"}.get(city, "暂无数据")


@tool
def search_courses(keyword: str, limit: int = 3) -> str:
    """按关键词搜索 智学 AI 网站的章节，返回最多 limit 条结果。"""
    lessons = ["Python 入门：列表与元组", "数据处理：Pandas 入门", "深度学习：反向传播", "大模型：RAG 与向量检索"]
    return "；".join([x for x in lessons if keyword.lower() in x.lower()][:limit]) or "没有找到"


print(json.dumps([f.schema for f in TOOLS.values()], ensure_ascii=False, indent=2))
```

这份 JSON 会和用户的问题一起发给模型。工具的**名称和描述写得是否清楚**，直接决定了模型能不能在正确的时机、用正确的参数调用它。

## 执行模型的调用请求

模型返回的调用请求只是一段 JSON 文字，可能有各种问题：工具名写错、缺参数、参数类型不对……程序必须先检查，再执行。和上一章一样，**出错时把错误信息返回给模型**，让它自己修正：

```python try
import inspect
import json


def get_weather(city: str) -> str:
    """查询某个城市今天的天气。"""
    return {"上海": "小雨，18℃", "北京": "晴，22℃"}.get(city, "暂无数据")


TOOLS = {"get_weather": get_weather}


def execute(call_json):
    try:
        call = json.loads(call_json)
    except json.JSONDecodeError:
        return "错误：调用请求不是合法的 JSON"
    func = TOOLS.get(call.get("name"))
    if func is None:
        return f"错误：没有工具 {call.get('name')}，可用工具：{list(TOOLS)}"
    args = call.get("arguments", {})
    params = inspect.signature(func).parameters
    for name, p in params.items():
        if name not in args and p.default is inspect.Parameter.empty:
            return f"错误：缺少参数 {name}"
        if name in args and not isinstance(args[name], p.annotation):
            return f"错误：参数 {name} 应为 {p.annotation.__name__} 类型"
    extra = set(args) - set(params)
    if extra:
        return f"错误：未知参数 {extra}"
    return func(**args)


calls = [
    '{"name": "get_weather", "arguments": {"city": "上海"}}',
    '{"name": "get_wether", "arguments": {"city": "上海"}}',
    '{"name": "get_weather", "arguments": {}}',
    '{"name": "get_weather", "arguments": {"city": 21}}',
    '{"name": "get_weather", "arguments": {"city": "北京", "date": "明天"}}',
]
messages = [{"role": "user", "content": "上海今天天气怎么样？"}]
for call in calls:
    result = execute(call)
    print(f"{call}\n   → {result}")
messages.append({"role": "tool", "content": execute(calls[0])})   # 结果作为 tool 消息发回模型
print("\n发回给模型的消息：", messages[-1])
```

## 工具本身也要安全

工具是 Agent 能力的来源，也是风险的来源。比如做一个“计算器”工具，最省事的写法是 `eval(表达式)`，但 `eval` 能执行**任意 Python 代码**。如果表达式来自模型，而模型又受到了提示词注入（上一关第 8 章），攻击者就可能借计算器执行危险操作。

更安全的做法是先**解析**表达式，只允许数字和四则运算：

```python try
import ast
import operator

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
       ast.Div: operator.truediv, ast.Pow: operator.pow, ast.USub: operator.neg}


def calculate(expression: str) -> str:
    """计算只包含数字和 + - * / ** 的算式。"""
    def walk(node):
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            return OPS[type(node.op)](walk(node.left), walk(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
            return OPS[type(node.op)](walk(node.operand))
        raise ValueError(f"不允许的内容：{ast.dump(node)[:40]}")

    try:
        return str(walk(ast.parse(expression, mode="eval").body))
    except Exception as e:
        return f"错误：{e}"


for expr in ["12345 * 6789", "(3 + 4) ** 2 / 7", "__import__('os').listdir('/')"]:
    print(f"{expr:<32} → {calculate(expr)}")
```

最后一个表达式如果交给 `eval`，就会列出系统根目录的文件；而 `calculate` 直接拒绝。设计工具的原则是：**只提供完成任务所必需的能力**。

## 设计好工具的要点

| 要点 | 说明 |
| --- | --- |
| 名称和描述清楚 | 写清楚做什么、什么时候用、参数的含义和格式，就像给新同事写文档 |
| 功能单一 | 一个工具做一件事，比一个“万能工具”更容易被正确使用 |
| 返回有用的信息 | 结果简洁；出错时说明原因和改正方法，而不是只返回“失败” |
| 控制返回长度 | 返回内容会占用上下文，搜索结果、文件内容要截断或分页 |
| 最小权限 | 只读的工具和能修改数据的工具分开，危险操作需要确认 |

## MCP：工具的“通用接口”

每个 Agent 应用都自己写一套工具，重复劳动很多。**MCP**（Model Context Protocol，模型上下文协议）是 2024 年底提出、现在被广泛采用的开放协议，它规定了 AI 应用和外部工具、数据源之间的通信方式。

可以把 MCP 理解为 AI 的 **USB 接口**：

- 工具开发者按 MCP 标准写一个 **MCP 服务器**，比如“文件系统”“数据库”“浏览器”“GitHub”；
- 支持 MCP 的 AI 应用（MCP 客户端）就能直接连接这些服务器，获得其中的工具，无需逐个适配。

不过，接入第三方的 MCP 服务器，等于让 Agent 使用别人写的工具，要像安装软件一样确认来源可信。

## 小结

- **工具调用**：模型输出结构化的调用请求（工具名 + 参数），由程序执行，再把结果作为 tool 消息发回模型。**模型从不自己执行工具。**
- 工具说明书用 **JSON Schema** 描述，名称和描述是否清楚直接影响调用质量。
- 执行前要检查工具名、必填参数和参数类型，出错时把错误信息反馈给模型。
- 工具本身要安全：不要用 `eval` 执行模型给出的内容，只提供完成任务所必需的能力。
- **MCP** 是连接 AI 应用与工具的开放协议，相当于 AI 的 USB 接口。

## 扩展阅读

- [什么是工具？（Hugging Face Agents 课程）](https://huggingface.co/learn/agents-course/zh-CN/unit1/tools)：讲清工具的描述怎样写进提示词、模型如何“调用”工具，并简单介绍了 MCP。
- [使用 Claude 进行工具使用（Claude 文档）](https://platform.claude.com/docs/zh-CN/agents-and-tools/tool-use/overview)：官方中文文档，演示用 JSON Schema 定义工具、处理调用请求并把结果发回模型的完整流程。
- [Function calling（OpenAI 文档）](https://developers.openai.com/api/docs/guides/function-calling)（英文）：OpenAI 的函数调用指南，含工具定义、调用流程和写好工具说明的建议。
- [What is the Model Context Protocol (MCP)?](https://modelcontextprotocol.io/docs/getting-started/intro)（英文）：MCP 官方介绍，说明它为什么被称为 AI 应用的“USB 接口”，以及服务器和客户端的关系。
- [Writing effective tools for AI agents（Anthropic）](https://www.anthropic.com/research/writing-tools-for-agents)（英文）：工程实践文章，讲怎样设计工具的名称、描述、返回内容和长度，对应本章“设计好工具的要点”。
