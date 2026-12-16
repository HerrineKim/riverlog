---
title: "깊이 우선 탐색 (DFS)"
concept: "DFS"
summary: "한 갈래를 갈 수 있는 데까지 파고든 뒤 되돌아오는 그래프 탐색으로, 스택이나 재귀로 구현한다."
tags: ["algorithm", "search", "graph", "dfs", "recursion"]
source: til
date: "2026-11-26"
sources: ["https://www.educative.io/blog/what-data-structures-and-algorithms-should-every-programmer-know"]
---

> 모 정점 찾기는 Aaron Xie의 「[What data structures and algorithms should every programmer know?](https://www.educative.io/blog/what-data-structures-and-algorithms-should-every-programmer-know)」(Educative, 2026.03)를 바탕으로 보강했다.

DFS(Depth-First Search, 깊이 우선 탐색)는 그래프를 탐색할 때 한 분기를 끝까지 탐색한 뒤에야 다음 분기로 넘어가는 알고리즘이다. 미로에서 한 방향으로 계속 가다가 막히면 가장 가까운 갈림길로 돌아가 아직 안 가 본 길로 다시 들어가는 방식이다. "쭉 내려가고 → 막히면 한 칸 되돌아가고 → 다시 쭉 내려가는" 이 원리를 응용한 것이 **백트래킹**이다.

## 동작 과정

가장 최근에 들어간 곳에서 다시 출발하므로 스택(Stack)을 사용한다.

1. 시작 노드를 스택에 넣고 방문 처리한다.
2. 스택 최상단 노드에 방문하지 않은 인접 노드가 있으면 그중 하나를 스택에 넣고 방문 처리한다. 없으면 최상단 노드를 꺼낸다.
3. 더 이상 할 수 없을 때까지 2를 반복한다.

```mermaid
flowchart LR
  n1["1"] --- n2["2"]
  n1 --- n3["3"]
  n2 --- n8["8"]
  n3 --- n4["4"]
  n3 --- n5["5"]
  n4 --- n5
  n8 --- n6["6"]
  n8 --- n7["7"]
  n6 --- n7
```

BFS 노트와 같은 그래프에서 노드 1부터, 번호가 작은 인접 노드부터 방문하면 다음과 같이 진행된다.

1. 1 → 인접한 2, 3 중 2로 내려간다.
2. 2 → 8 → 8의 인접 노드 6, 7 중 6 → 6에서 7로 내려간다.
3. 7, 6, 8, 2 모두 더 갈 곳이 없으므로 차례로 꺼내며 1까지 되돌아온다.
4. 1 → 아직 안 간 3 → 4 → 5.

탐색 순서는 1 → 2 → 8 → 6 → 7 → 3 → 4 → 5다.

## 재귀로 구현하기

함수 호출 자체가 시스템 스택에 쌓이므로, 재귀를 쓰면 스택을 직접 만들지 않아도 된다.

```python
def dfs(graph, v, visited):
    visited[v] = True
    print(v, end=' ')
    for nxt in graph[v]:
        if not visited[nxt]:
            dfs(graph, nxt, visited)

graph = [
    [],
    [2, 3],
    [1, 8],
    [1, 4, 5],
    [3, 5],
    [3, 4],
    [7, 8],
    [6, 8],
    [2, 6, 7],
]
visited = [False] * 9   # 인덱스와 노드 번호를 맞추려고 0번을 비워 둔다
dfs(graph, 1, visited)  # 1 2 8 6 7 3 4 5
```

방문 처리 덕분에 노드마다 한 번만 출력된다.

## 스택으로 구현하기

재귀 깊이가 깊어질 수 있는 문제(노드 수만 개 이상의 일자형 그래프 등)에서는 명시적 스택을 쓴다.

```python
def dfs_iterative(graph, start):
    visited = [False] * len(graph)
    stack = [start]
    order = []
    while stack:
        v = stack.pop()
        if visited[v]:
            continue
        visited[v] = True
        order.append(v)
        # 작은 번호부터 방문하려면 역순으로 넣는다
        for nxt in reversed(graph[v]):
            if not visited[nxt]:
                stack.append(nxt)
    return order
```

명시적 스택을 배열로 직접 잡을 때(C 등)는 크기를 정해야 한다. 칸을 스택에 넣는 순간 방문 처리하면 한 칸이 두 번 들어가지 않으므로 스택 크기는 칸 수(격자라면 행 × 열)를 넘지 않는다. 위 코드처럼 꺼낼 때 방문 처리하면 같은 칸이 여러 번 쌓일 수 있어 최악에 간선 수만큼 커진다.

방문 배열을 따로 두기 싫다면 지도 자체에 표시할 수 있다. 맵이 ASCII 문자라면 최상위 비트(0x80)는 쓰이지 않으므로 `map[r][c] |= 0x80`으로 방문을 표시하고, 원래 문자는 `map[r][c] & 0x7F`로 읽는다. 탐색이 끝나면 비트를 지워 원래 맵을 되돌린다. 추가 메모리 없이 방문 여부와 원래 값을 함께 담는 요령이다. 맵을 다른 용도로 다시 써야 하면 복원을 잊지 않는다.

> 파이썬 재귀 깊이 기본 한도는 1000이다. 재귀 DFS를 쓸 때는 `sys.setrecursionlimit(10**6)`으로 늘리거나 반복문 버전을 쓴다.

시간 복잡도는 인접 리스트 기준 O(V + E), 메모리는 현재 경로의 깊이에 비례한다. 트리에서 "방문 처리 후 자식으로 재귀"하는 위 형태의 DFS는 전위 순회(preorder) 순서와 같다.

## DFS가 잘 맞는 문제

- **모든 경우를 다 살펴야 하는 문제**: 부분집합, 순열, 조합 만들기
- **백트래킹**: 조건에 맞지 않으면 즉시 되돌아가 탐색 공간을 줄이는 문제
- **연결 요소 세기**, 영역(섬) 개수 구하기
- 방향 그래프의 사이클 판별, 위상 정렬
- 경로를 따라가며 상태(합계, 선택 목록 등)를 들고 다녀야 하는 문제
- **모 정점(mother vertex) 찾기**: 방향 그래프에서 모든 정점에 닿을 수 있는 정점을 찾는다. 아직 방문하지 않은 정점마다 DFS를 새로 시작하며 그래프 전체를 훑으면, 마지막으로 DFS를 시작한 정점만 후보로 남는다. 그 정점에서 DFS를 한 번 더 돌려 모든 정점에 닿으면 답이고, 아니면 모 정점이 없다. 전체 O(V + E)다

가중치 없는 그래프에서 BFS는 출발점과 가까운 정점부터 방문한다. 처음 도착한 경로가 최단 경로이므로 거리를 구할 때는 BFS를 쓴다. DFS로 처음 찾은 경로는 더 길 수 있다.

## 예제: 부분집합 합 + 가지치기

> 예: N명(N ≤ 20)의 점원 키가 주어질 때, 몇 명을 골라 쌓은 탑의 높이가 B 이상이 되는 경우 중 B와의 차이가 가장 작은 값 구하기

각 점원을 "포함한다 / 포함하지 않는다"로 갈라지는 DFS다. 경우의 수는 2²⁰ ≈ 100만이지만, 이미 현재 최선보다 높아진 경로는 더 볼 필요가 없으므로 잘라낸다.

```python
def min_over(heights, b):
    n = len(heights)
    best = float('inf')

    def dfs(i, total):
        nonlocal best
        if total - b >= best:      # 가지치기: 더 쌓아도 나아질 수 없다
            return
        if i == n:
            if total >= b:
                best = total - b
            return
        dfs(i + 1, total + heights[i])  # i번째 점원 포함
        dfs(i + 1, total)               # 포함하지 않음

    dfs(0, 0)
    return best

print(min_over([3, 1, 2, 3, 4], 10))  # 3 + 1 + 2 + 4 = 10 → 0
```

## 핵심 정리

- DFS = 스택(또는 재귀) + 방문 처리, O(V + E)
- 한 경로를 끝까지 파고드는 특성 덕분에 완전 탐색·백트래킹의 기반이 된다.
- 재귀 깊이 제한(`sys.setrecursionlimit`)을 항상 염두에 둔다.
- 최단 거리는 BFS, 모든 경우 탐색은 DFS가 기본 선택이다.

관련 노트: [[stack|스택]], [[recursion|재귀 함수]], [[bfs|BFS]], [[brute-force|완전 탐색과 백트래킹]], [[graph-basics|그래프의 기본]], [[articulation-point|단절점과 단절선]], [[euler-circuit|오일러 회로]]
