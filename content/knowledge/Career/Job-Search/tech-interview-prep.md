---
title: "기술 면접 준비: 유형별 대비와 시스템 디자인 7단계"
concept: "Tech Interview"
summary: "개발자 기술 면접은 코딩, 시스템 디자인, 객체 지향 설계(OOD), 행동(behavioral) 면접으로 나뉜다. 유형별로 무엇을 보는지와 준비 자료, 퀴즈·온라인 코딩 테스트·과제·화상 면접·온사이트 같은 진행 형식별 대비, 면접 언어 고르기, 남은 시간에 맞춘 준비 계획(주제 우선순위, Blind 75·Grind 75), 코딩 인터뷰를 자기소개 → 질문 명확화 → 접근 논의 → 말하며 코딩 → 테스트 → 역질문으로 진행하는 법을 정리하고, 시스템 디자인 면접의 유형과 요구 사항 확인 → 용량 추정 → 상위 설계 → DB 설계 → 인터페이스 설계 → 확장성 → 신뢰성의 7단계를 다룬다. 자료구조를 직접 구현하고 비교로 설명하는 준비와, 모른 척 넘어가던 빈칸(비트, 네트워크, SQL, 테스트, 리눅스) 채우기도 다룬다."
tags: ["career", "interview", "job-search", "architecture", "algorithm"]
source: other
date: "2026-11-25"
sources: ["https://sites.google.com/site/steveyegge2/five-essential-phone-screen-questions", "https://bytebytego.com/guides/how-to-ace-system-design-interviews-like-a-boss", "https://gyoogle.dev/blog/", "https://bytebytego.com/guides/my-recommended-materials-for-cracking-your-next-technical-interview", "https://jeinalog.tistory.com/30", "https://github.com/donnemartin/system-design-primer", "https://www.techinterviewhandbook.org/software-engineering-interview-guide/", "https://www.techinterviewhandbook.org/coding-interview-prep/", "https://www.techinterviewhandbook.org/coding-interview-study-plan/", "https://www.techinterviewhandbook.org/coding-interview-cheatsheet/", "https://www.techinterviewhandbook.org/best-practice-questions/", "https://www.techinterviewhandbook.org/programming-languages-for-coding-interviews/", "https://www.techinterviewhandbook.org/interview-formats-top-companies/", "https://www.techinterviewhandbook.org/mock-interviews/", "https://www.techinterviewhandbook.org/landscape/", "https://www.techinterviewhandbook.org/system-design/", "https://grokkingtechinterview.com/the-complete-guide-to-the-system-design-interview-in-2022-e2d30fe22448", "https://www.reddit.com/r/ExperiencedDevs/comments/q4xj42/best_way_to_learnpracticeprepare_for_system/", "https://github.com/karanpratapsingh/system-design", "https://designed-to-scale.vercel.app/", "https://www.reddit.com/r/cscareerquestions/comments/1jov24/heres_how_to_prepare_for_tech_interviews/"]
---

> ByteByteGo의 System Design 101 가이드 「[How to Ace System Design Interviews](https://bytebytego.com/guides/how-to-ace-system-design-interviews-like-a-boss)」, 「[Recommended Materials for Technical Interviews](https://bytebytego.com/guides/my-recommended-materials-for-cracking-your-next-technical-interview)」를 바탕으로 재구성한 노트다.
> 진행 형식, 언어, 준비 계획, 코딩 인터뷰 진행 순서, 시스템 디자인 면접 유형은 Tech Interview Handbook의 「[Software Engineer Interview Guide](https://www.techinterviewhandbook.org/software-engineering-interview-guide/)」, 「[Coding Interview Prep](https://www.techinterviewhandbook.org/coding-interview-prep/)」, 「[Study Plan](https://www.techinterviewhandbook.org/coding-interview-study-plan/)」, 「[Best Practice Questions](https://www.techinterviewhandbook.org/best-practice-questions/)」, 「[Programming Languages](https://www.techinterviewhandbook.org/programming-languages-for-coding-interviews/)」, 「[Coding Interview Cheatsheet](https://www.techinterviewhandbook.org/coding-interview-cheatsheet/)」, 「[Interview Formats](https://www.techinterviewhandbook.org/interview-formats-top-companies/)」, 「[Mock Interviews](https://www.techinterviewhandbook.org/mock-interviews/)」, 「[Landscape](https://www.techinterviewhandbook.org/landscape/)」, 「[System Design](https://www.techinterviewhandbook.org/system-design/)」로, 코딩 인터뷰의 말하기 원칙은 「[구글 신입 엔지니어 인터뷰 준비 후기](https://jeinalog.tistory.com/30)」를 바탕으로 보강했다.
> Educative의 「[The complete guide to the System Design Interview](https://grokkingtechinterview.com/the-complete-guide-to-the-system-design-interview-in-2022-e2d30fe22448)」로 면접관이 보는 것, 준비의 세 갈래, 면접의 변천, 답하는 요령, 단골 문제를 보강했다.
> 시스템 디자인 준비·연습법과 책 목록은 Reddit r/ExperiencedDevs의 「[Best way to learn/practice/prepare for system design interviews](https://www.reddit.com/r/ExperiencedDevs/comments/q4xj42/best_way_to_learnpracticeprepare_for_system/)」 토론을 바탕으로 보강했다.
> 시스템 디자인 면접의 확장 요구 사항, 추정 질문, 데이터 모델 순서, 병목 체크리스트, 태도는 karanpratapsingh의 「[System Design](https://github.com/karanpratapsingh/system-design)」 강의 저장소를 바탕으로 보강했다.
> 「자료구조는 직접 구현하고 비교로 설명한다」와 빈칸 채우기는 1,000번 넘게 면접을 본 면접관의 Reddit 글 「[Here's How to Prepare for Tech Interviews](https://www.reddit.com/r/cscareerquestions/comments/1jov24/heres_how_to_prepare_for_tech_interviews/)」(2013.08)를 바탕으로 보강했다.

## 면접 유형과 준비 자료

| 유형 | 보는 것 | 준비 방법과 자료 |
| --- | --- | --- |
| 코딩 | 자료구조·알고리즘으로 문제를 풀고, 생각을 말로 설명하며 코드로 옮기는 힘. 한 라운드는 보통 30~45분이다 | LeetCode 같은 문제 사이트에서 유형별로 푼다. NeetCode처럼 유형별로 묶은 목록, 『코딩 인터뷰 완전 분석』([[coding-test\|코딩 테스트 접근법]]) |
| 시스템 디자인 | 모호한 요구를 구체화하고, 구성 요소를 조립하고, 트레이드오프를 설명하는 힘. 주로 몇 년 차 이상 경력직에게 내고, 인턴에게는 거의 내지 않는다 | 『가상 면접 사례로 배우는 대규모 시스템 설계 기초』 1·2권, 『데이터 중심 애플리케이션 설계』, 설계 사례 강의 |
| 객체 지향 설계(OOD) | 클래스와 책임을 나누고 관계를 그리는 힘. 주차장, 엘리베이터 같은 문제 | 『헤드 퍼스트 디자인 패턴』, OOD 문제 모음. 풀이 순서와 17개 사례는 [[ood-interview-approach\|객체 지향 설계 면접]], 패턴은 [[gof-design-patterns\|GoF 디자인 패턴]] |
| 행동(behavioral) | 협업, 갈등, 실패, 주도성에 대한 실제 경험 | STAR 기법(상황 → 과제 → 행동 → 결과)으로 사례를 미리 정리한다. Tech Interview Handbook 같은 공개 자료([[behavioral-interview-questions\|인성 면접 준비]], 평가 기준은 [[behavioral-interview-rubrics\|인성 면접 평가 기준]]) |
| 모의 면접 | 실전 압박 속에서 말하며 푸는 연습 | 동료와 짝을 지어 번갈아 면접관을 맡거나, 현업 엔지니어와 익명으로 연습하는 플랫폼(interviewing.io 등)을 쓴다. 익명이라 부담이 적고, 끝나면 양쪽이 서로 피드백을 남긴다. 처음이라면 녹화된 모의 면접을 먼저 보며 흐름을 익힌다. interviewing.io는 모바일·프론트엔드·엔지니어링 매니저처럼 직군별 모의 면접도 있고, 모의 면접 성적이 좋으면 제휴 회사의 실제 면접을 바로 잡을 수 있다 |

지원은 LinkedIn, Indeed 같은 채용 플랫폼과 회사 채용 페이지, 추천(referral)으로 한다. 빅테크 정규직으로 가는 가장 쉬운 길은 **인턴 전환**이다. 인턴 면접은 보통 2라운드로 정규직(4~5라운드)보다 짧고, 회사는 이미 함께 일해 본 인턴에게 정규직 제안을 주는 것을 위험이 낮은 채용으로 본다. 미국 채용 절차는 [[us-hiring-process|미국 개발자 채용 프로세스와 ATS]], 프론트엔드 면접은 [[frontend-interview|프론트엔드 면접 유형과 준비법]]에 있다.

## 진행 형식별 대비

같은 코딩 문제라도 어떤 형식으로 보느냐에 따라 준비할 것이 다르다. 채용 단계의 순서는 [[us-hiring-process|미국 개발자 채용 프로세스와 ATS]]에 있다.

| 형식 | 빈도 | 특징 | 대비 |
| --- | --- | --- | --- |
| 퀴즈 | 가끔 | 초기 거르기. 리크루터나 자동 채점이 답이 정해진 질문을 낸다(비트 연산 결과, 버블 정렬의 시간 복잡도) | 자료구조·복잡도 같은 기본 개념을 짧게 답할 수 있게 한다 |
| 온라인 코딩 테스트(OA) | 가끔 | 초반에 HackerRank 같은 플랫폼에서 혼자 푼다. **입력을 stdin에서 읽고 결과를 stdout으로 출력**해야 하는 경우가 많다 | LeetCode는 함수만 채우므로, 입출력을 직접 다루는 연습을 따로 해 둔다 |
| 과제(take-home) | 드묾 | 항공편 목록 앱, 칸반 보드, 스네이크 게임처럼 큰 결과물로 설계 감각을 본다. 스타트업·작은 회사에 많다 | 동작보다 구조·테스트·README로 판단 과정을 보여 준다 |
| 화상·전화 면접(phone screen) | 흔함 | Zoom·Meet 등으로 연결해 CoderPad, CodePen(프론트엔드), Google Docs 같은 공유 편집기에서 푼다. **코드를 실행할 수 없는 경우가 많다** | 실행 없이 손으로 예제를 따라가며 검증하는 연습(아래 「코딩 인터뷰 진행 원칙」) |
| AI 도구를 쓰는 평가·해커톤 | 늘어나는 중 | 회사가 정한 모델만 쓰게 한다. 일부러 성능이 낮은 구형 모델을 주고 다루는 능력을 보기도 한다. 이런 모델은 앞에서 넣은 문서·대화를 금방 잊는다 | 요구 사항·제약·출력 형식을 담은 자세한 프롬프트를 미리 써 두고, 맥락을 매번 명시적으로 다시 넣는다 |
| 온사이트(final round) | 거의 항상 | 몇 시간 동안 코딩·시스템 디자인·행동 면접을 여러 라운드 연달아 본다. 화이트보드나 본인 노트북을 쓰고, 직원과의 점심이 끼기도 한다. 해외 지원자는 회사가 항공·숙박을 대 주기도 한다 | 노트북을 쓰는 회사(비상장·작은 회사에 많다)라면 편집기·언어 환경을 미리 세팅해 간다. 점심은 평가보다 회사 문화를 엿볼 기회로 쓴다 |

온사이트는 회사마다 라운드 구성이 다르지만 다음 꼴이 반복된다. 지원 회사의 후기로 조합을 확인한다.

| 라운드 | 내용 |
| --- | --- |
| 알고리즘 코딩 | 2~4회. 문제를 빨리 풀면 한 라운드에 여러 문제를 받는다. 실행 가능한 코드를 중시하는 회사는 본인 노트북에서 풀게 하고 API 문서 검색을 허용하기도 한다 |
| 시스템 디자인·아키텍처 | 1~2회. 레벨이 높을수록 늘어난다 |
| 프론트엔드 코딩 | 프론트엔드 지원자만. 프레임워크 자유인 곳과 Vanilla JS만 허용하는 곳이 있다([[frontend-interview\|프론트엔드 면접 유형과 준비법]]) |
| 과거 경험·프로젝트 | 엔지니어링 매니저와 이력서·일하는 방식을 이야기한다. 끝에 짧은 기술 질문이 붙기도 한다 |
| 교차 직군(cross-functional)·문화 적합성 | 다른 직군 직원이 비기술 질문으로 문화 적합성을 본다. 비기술이지만 탈락 사유가 될 만큼 비중이 크다 |
| 코드 리뷰, 기술 발표 | 일부 회사가 시니어 레벨에 더한다. 실제 PR을 리뷰하거나 과거 작업을 발표한다 |

- **채용 결정과 레벨 결정은 따로 한다.** 레벨은 면접에서 드러난 경력과 리더십 신호로 정한다.
- 일부 회사(Google 등)는 면접을 통과한 뒤 **팀 매칭**(team matching)을 거쳐야 오퍼가 나온다. 여러 팀 매니저와 이야기해 서로 맞는 팀을 찾는다.
- 서류 단계는 문제 풀이 실력보다 **이력서가 경력을 어떻게 보여 주느냐**로 갈린다([[resume-writing|합격하는 영문 레주메 작성법]]). 서류를 통과한 뒤에는 과거 성과보다 코딩 실력의 비중이 커진다.
- 연봉 이야기는 과정 중 언제든 나올 수 있다. 원칙은 [[job-offer-negotiation|연봉 협상]]에 있다.

## 면접 언어 고르기

**이미 잘 쓰는 언어로 본다.** 면접의 병목은 쓰는 손이 아니라 생각이다. 면접을 위해 새 언어를 익히는 것은 몇 주 이상 걸려 손해다. 고르는 기준은 셋이다.

| 기준 | 내용 |
| --- | --- |
| 면접 적합성 | 표준 라이브러리와 자료구조가 풍부한 고수준 언어가 유리하다. Python은 `len()`, `for ... in`, 슬라이싱(`arr[-1]`, `arr[::-1]`)이 자료구조 전반에 똑같이 통해 코드가 가장 짧다. Java·C++는 타입 선언만큼 타이핑이 늘고, 화이트보드에서 특히 티가 난다 |
| 익숙함 | 회사에서 Java를 쓰고 있고 다른 언어에 익숙해질 시간이 없다면 Java로 본다. 일과 면접 사이에 언어를 오가는 비용을 피한다 |
| 직군 예외 | 프론트엔드·iOS·Android처럼 직군 언어(JavaScript, Swift, Kotlin)가 정해진 면접은 그 언어로 본다 |

| 등급 | 언어 |
| --- | --- |
| 추천 | Python, C++, Java, JavaScript |
| 무난(추천 언어에 익숙하면 그쪽) | Go, Ruby, PHP, C#, Swift, Kotlin |
| 피함 | C(표준 자료구조가 없고 메모리를 직접 관리한다), Haskell, Erlang, Perl, Matlab |

- 새 언어를 배울 이유가 되는 것은 **면접이 그 언어를 요구할 때**와 **준비 시간이 넉넉할 때**뿐이다. 지원 회사가 그 언어를 많이 써서 잘 보이고 싶다는 것은 이유가 되지 않는다.
- JavaScript처럼 큐·힙이 내장되지 않은 언어라면, 「이런 메서드와 시간 복잡도를 가진 힙이 있다고 가정해도 될까요?」라고 묻는다. 그 구현이 문제의 핵심이 아니면 대개 허락된다. 적절한 자료구조를 고르는 것이 구현 세부보다 중요하다.

## 준비 계획

**LeetCode 문제를 처음부터 다 풀려는 것은 시간 낭비다.** 문제당 30분, 하루 3시간이면 3~4주에 160문제 정도이고, 그마저 패턴으로 남지 않는다. 남은 시간을 먼저 계산하고 중요한 주제부터 순서를 정한다.

- **최소 30시간, 제대로 하려면 약 100시간**이 든다. 여유가 있으면 **약 3개월, 주 11시간**이 기준이다. 일정은 날짜별 남은 시간으로 쪼개 적되, 지치지 않게 보수적으로 잡는다.
- 한 주제를 **공부한 직후 그 주제의 문제를 푼다.** 기억에 남고 효율이 좋다. 해설은 정답 코드보다 **접근하는 사고 과정**을 이해한다.
- 연습할 때부터 아래 「코딩 인터뷰 진행 원칙」의 행동(질문 명확화, 말하며 풀기, 테스트)과 [[coding-test|코딩 테스트 접근법]]의 풀이·최적화 기법을 같이 쓴다. 제출 전에 테스트 케이스를 직접 만들어 따라가 보는 등 실전처럼 푼다.
- 문제 연습은 LeetCode가 면접에 가장 가깝고, HackerRank·Codeforces는 경시대회 쪽이다. 『코딩 인터뷰 완전 분석』 같은 책을 읽는 것보다 고른 언어로 직접 푸는 시간이 효과가 크다.
- 답을 외우지 말고 **문제 유형(패턴)**을 익힌다. 투 포인터, 슬라이딩 윈도, BFS·DFS처럼 패턴별로 묶은 강의(Grokking the Coding Interview, AlgoMonster)나 유형별 문제 목록이 이 방식이다.

### 학습 순서 세 가지

자료구조·알고리즘 기초가 약하면 문제 연습 전에 먼저 복습한다. 순서는 남은 시간으로 고른다.

| 방식 | 진행 | 맞는 경우 |
| --- | --- | --- |
| 너비 우선 | 모든 주제를 한 번 훑은 뒤 여러 주제의 문제를 섞어 푼다 | 한 달 정도 있을 때 |
| 깊이 우선 | 한 주제를 익히고 문제를 많이 푼 뒤 다음 주제로 간다 | 시간이 적을 때. 우선순위 높은 주제만 한다 |
| 깊이 우선 후 너비 | 주제마다 몇 문제씩 풀며 넘어가고, 마지막에 전 주제를 섞어 푼다 | 한 달보다 많을 때 |

뒤 주제로 넘어가며 앞 주제를 잊지 않도록 **어떤 식으로든 섞어 푸는 너비 단계를 넣는다.**

### 주제 우선순위와 12주 계획

1~4주는 주제별 공부와 연습, 5~12주는 문제 목록으로 심화 연습을 한다.

| 주 | 주제(우선순위, 시간) |
| --- | --- |
| 1 | [[data-structures\|배열]](높음, 2h), 문자열(높음, 3h), [[hash-table\|해시 테이블]](중간, 3h), [[recursion\|재귀]](중간, 3h) |
| 2 | 정렬·탐색(높음, 3h), 행렬(높음, 1h), [[data-structures\|연결 리스트]](중간, 3h), [[queue-deque\|큐]](중간, 2h), [[stack\|스택]](중간, 2h) |
| 3 | [[tree\|트리]](높음, 4h), [[graph-basics\|그래프]](높음, 4h), [[heap-priority-queue\|힙]](중간, 3h), [[data-structures\|트라이]](중간, 3h) |
| 4 | 구간(interval, 중간, 2h), [[dynamic-programming\|동적 계획법]](낮음, 4h), 비트 연산(낮음, 2h), 수학(낮음, 1h), 기하(낮음, 1h) |
| 5~12 | Grind 75 목록으로 심화 연습 |

- **배열·문자열이 가장 많이 나온다.** 다익스트라·플로이드-워셜 같은 고급 그래프 알고리즘은 해외 코딩 인터뷰에서는 드물다. 트리 순회(전위·중위·후위)와 BFS·DFS가 기본이다.
- **동적 계획법은 투자 대비 효과가 낮아 우선순위가 가장 낮다.** 다만 Google처럼 여전히 내는 회사가 있고, 많은 DP 문제는 재귀·백트래킹으로도 풀린다.

### 자료구조는 직접 구현하고 비교로 설명한다

자료구조는 면접에 두 가지 방식으로 나온다. 코딩 문제에서 **알맞은 것을 알맞은 때에 쓰는지**, 그리고 코드 없이 「Z 상황에서 Y 대신 X를 쓰는 이유」를 묻는 **비교 질문**이다. 둘 다 대비하려면 자료구조마다 세 가지를 준비한다.

| 준비 | 내용 |
| --- | --- |
| 연산의 복잡도와 그 이유 | 삽입·삭제·조회의 빅오를 외우지 말고 구조에서 끌어낸다. 해시 테이블은 충돌 해결 방식(체이닝, 개방 주소법)과 분할 상환 O(1)의 뜻까지([[hash-table\|해시 테이블]]) |
| 직접 구현 | 남이 쓴 코드를 읽기만 하면 아는 것 같은 착각이 남는다. 에디터를 열고 직접 짜 봐야 빈칸이 드러난다 |
| 실제 쓰임 | 언제 이것이 최선인지 예를 하나씩 든다 |

대상은 배열, 연결 리스트, 스택·큐, 트리(이진 탐색 트리, 레드-블랙 트리 같은 균형 트리), 힙, 해시 테이블, 그래프(방향·무방향·가중치), 트라이다. 삽입 순서나 접근 순서를 기억하는 해시 맵(Java `LinkedHashMap`)은 LRU 캐시 구현 문제로 자주 나온다([[caching-strategies\|캐시 전략]]).

알고리즘은 정렬(비교 정렬과 계수·기수 같은 비비교 정렬), 트리 순회(전위·중위·후위·레벨), BFS·DFS를 직접 구현할 수 있게 한다. BFS와 DFS는 **언제 어느 쪽을 쓰는지**를 설명할 수 있어야 한다. 가중치 없는 최단 경로는 BFS, 경로를 끝까지 따라가 보는 백트래킹은 DFS이고, 공간 전체를 볼 필요가 없을 때 둘의 차이가 커진다. 재귀와 직접 만든 스택·큐 두 방식으로 모두 짜 본다.

### 문제 목록: Blind 75와 Grind 75

| 목록 | 내용 |
| --- | --- |
| Blind 75 | LeetCode에서 다른 문제의 기법이 대부분 들어 있는 75문제를 고른 목록. 익명 커뮤니티 Blind에 공유되며 이 이름이 붙었다. 이후 50문제·5주 일정으로 줄인 판도 있다 |
| Grind 75 | Blind 75의 후속. 남은 주 수, 주당 시간, 난이도·주제 필터에 맞춰 문제 일정을 만들어 주고 진도를 기록한다. 우선순위와 주제 간 균형을 함께 따진다 |

5주 일정은 주제 순서를 보여 준다: 1주 배열·문자열(Two Sum, Valid Parentheses, Product of Array Except Self, Merge Intervals), 2주 연결 리스트·행렬·슬라이딩 윈도우(Reverse Linked List, Number of Islands, Longest Substring Without Repeating Characters), 3주 트리·그래프·힙(Validate BST, Course Schedule, Top K Frequent Elements), 4주 심화 자료구조(Implement Trie, Merge K Sorted Lists, Find Median from Data Stream), 5주 동적 계획법(Coin Change, Word Break).

### 문제 밖의 준비

- **자기소개와 역질문**: 거의 모든 면접의 처음과 끝에 들어간다. 약 3시간을 따로 잡아 준비한다([[behavioral-interview-questions#자기소개: 엘리베이터 피치|자기소개]], [[interview-attitude#마지막 역질문|역질문]]).
- **모의 면접**: 계획의 **60% 정도를 지났을 때** 일정을 잡기 시작한다. 플랫폼은 면접관이 시간대를 미리 열어 두는 방식이라 예약이 필요하다.
- 시간이 남으면 문제 **패턴**(슬라이딩 윈도우, 투 포인터 등)을 익힌다. 자주 나오는 문제 밖의 낯선 문제도 패턴의 조합으로 풀린다.
- **모른 척 넘어가던 빈칸을 채운다.** 「이것만은 안 물어봤으면」 싶은 주제를 떠올려 적으면 그게 공부 목록이다. 중요하지 않다고 믿어도 면접관은 중요하다고 볼 수 있다. 막상 해 보면 생각보다 쉽게 채워지는 것이 대부분이다.

| 빈칸 | 최소한 할 수 있어야 하는 것 |
| --- | --- |
| 코드 작성 | 경력이 길어도, 아키텍트·관리자 자리라도 면접관과 함께 간단한 코드를 짤 수 있어야 한다. 여기서 무너지는 경력자가 많다 |
| 비트와 바이트 | 쓰는 언어의 비트 시프트·마스크, 빅·리틀 엔디언. 「정수의 비트 표현이 회문인지 판정하라」 정도는 풀어 본다([[bit-manipulation\|비트 연산 기법]]) |
| 인터넷의 동작 | 주소창에 URL을 치면 무슨 일이 일어나는지, 소켓, TCP/IP, HTTP, 계층마다 맡는 일([[osi-7-layer\|OSI 7계층]]) |
| 데이터베이스 | 지원하는 일이 DB를 쓴다면 기본 SQL과 데이터 모델링([[sql-basics\|SQL 기초]]) |
| 테스트 | 코드를 짜고 테스트를 붙여 본 경험, TDD가 무엇인지 |
| 리눅스 | 윈도우만 써 왔다면 리눅스를 한동안 써 본다([[linux-commands\|자주 쓰는 리눅스 명령어 지도]]) |

## 코딩 인터뷰 진행 원칙

코딩 인터뷰는 정답만이 아니라 **풀이 과정을 말로 전달하는 능력**도 본다. 빅테크는 공통으로 **소통, 문제 해결, 기술 역량, 테스트** 네 가지를 평가한다. 항목별 신호와 점수 구간은 [[coding-interview-rubric|코딩 인터뷰 평가 기준]]에 있다. 문제 하나를 네 단계로 나눠 72점으로 스스로 채점하는 표는 [[coding-interview-self-rubric|코딩 인터뷰 자기 채점표]]에 있다.

### 면접 전 준비

| 형식 | 준비 |
| --- | --- |
| 공통 | 편한 옷(대부분 캐주얼이면 된다). 자기소개와 역질문을 준비한다 |
| 화상 | 펜과 종이(트리·그래프는 그려 보면 쉽다), 스피커 대신 이어폰과 조용한 장소, 인터넷·카메라·마이크 점검. CoderPad·CodePen의 단축키, 자동 완성, 탭 간격을 미리 설정한다 |
| 전화 | 이어폰을 끼고 전화기는 내려놓아 두 손으로 타이핑한다. 링크·코드를 주고받기 쉬운 화상 도구로 바꿀 수 있는지 요청한다 |
| 화이트보드 | 나중에 줄을 끼워 넣을 수 있게 줄 사이를 띄워 쓴다 |

### 면접 중 여섯 단계

| 단계 | 할 일 | 하지 않을 것 |
| --- | --- | --- |
| 1. 자기소개 | 1~2분 안에 몇 문장으로, 밝게 | 길게 말해 코딩 시간을 깎는다 |
| 2. 질문 명확화 | 문제를 내 말로 다시 말한다. 질문은 일부러 모호하게 주어지므로 **최소 2~3개를 묻는다**: 트리인가 순환 있는 그래프인가, 입력을 바꿔도 되나, 정렬돼 있나(이진 탐색 가능 여부), 입력 크기와 범위, 음수·실수·빈 값·null·중복이 있나. 간단한 예제(`"KAYAK"` → true)를 면접관과 맞춰 본다 | 바로 코딩을 시작한다 |
| 3. 접근 논의 | 접근 몇 가지를 큰 그림으로 말하고 동료와 의논하듯 트레이드오프를 비교한다. 예: Two Sum은 이중 반복(시간 O(n²), 공간 O(1))과 해시 테이블 한 번 훑기(시간·공간 O(n)). 시간·공간 복잡도와 그 이유를 말하고, 가장 나은 접근에 합의한 뒤 최적화한다. 문제에 따라 5~10분 걸리고, 이때 면접관이 힌트를 준다. 막혀도 어디서 막혔는지 말한다 | 주어진 정보를 흘린다. 자기 분석에 자신 없어 보인다 |
| 4. 말하며 코딩 | 면접관이 동의한 뒤에 시작한다. 무엇을 하려는지 설명하며, 설명할 수 있을 만큼의 속도로 쓴다. 의사 코드가 아니라 **실행 가능한 코드**를 쓰고, 이름은 뜻이 드러나게(`multiplesOfThree`) 짓는다. 상위 함수를 먼저 쓰고 작은 보조 함수로 나눈다. `reduce`, `min` 같은 흔한 함수는 써도 되는지 묻는다. 면접이라 생략하는 부분은 「실무라면 정규식으로 파싱하겠다」처럼 말로 밝힌다 | 면접관 말을 끊는다(대개 힌트다). 주석에 시간을 쓴다. 한 글자나 지나치게 긴 이름을 쓴다. 복사한 코드를 확인 없이 붙인다 |
| 5. 검증과 테스트 | 「다 했다」고 말하기 전에 남이 쓴 코드를 처음 보듯 다시 읽으며 off-by-one 같은 실수를 찾는다. 큰 입력, 빈 입력, 원소 하나, 음수 같은 경계 사례를 면접관과 함께 떠올려 **한 줄씩 손으로 따라간다.** 리팩터링할 곳, 최종 복잡도, 시간이 더 있으면 고칠 점을 말한다 | 끝났다고 바로 선언한다. 면접관과 논쟁한다 |
| 6. 마무리 | 회사에 맞춘 역질문을 하고 감사 인사를 한다 | 질문 없이 끝낸다 |

말하기 원칙은 단계 전체에 걸친다. **떠오르는 접근과 고민 중인 선택지를 계속 말하고**, 혼자 연습할 때부터 말하면서 푼다. 막혀도 침묵하지 않으면 면접관이 힌트를 줄 수 있다. 제한 시간 안에 풀고 설명하는 모의 면접을 반복하고, 준비 기간을 넉넉히 잡아 긴장을 줄이는 루틴을 만든다.

### 면접 후

- 받은 질문과 내 답을 기록해 둔다. 다음 면접 준비의 재료가 된다.
- 면접관에게 감사 메일이나 LinkedIn 연결 요청을 보낸다([[interview-attitude#면접 후: 감사 메일|감사 메일 쓰는 법]]).
- 몇 번은 떨어진다고 전제한다. 면접관도 잘하는 사람과 못하는 사람이 있어서, 좋은 후보가 운 나쁘게 맞지 않는 면접관들을 만나 떨어지기도 한다. 그렇다고 배울 것을 건너뛰지는 말고, 면접을 규칙이 정해진 게임으로 받아들여 연습으로 이긴다.
- 떨어진 회사에 다시 지원하면 과거 면접 피드백을 면접관이 볼 수 있다. 그때보다 무엇이 나아졌는지 보여 줄 수 있게 원인을 돌아보고 채운다.

### 자주 나오는 문제

기술 면접의 코딩 문제는 생각보다 어렵지 않은 경우가 많다. 자주 나오는 유형은 문자열 조작(뒤집기·조합·자르기), 간단한 길 찾기, [[stack|스택]]·[[queue-deque|큐]]·연결 리스트 응용, [[binary-search|이진 탐색]], [[dfs|깊이 우선 탐색]]·[[bfs|너비 우선 탐색]]이다. **주요 알고리즘의 시간 복잡도([[big-o|빅오 표기법]])는 외워 간다.** 바로 답하는 지원자가 드물어 차이가 난다. 막혔을 때 접근을 찾는 법과 최적화 기법, 출제 유형별 우선순위는 [[coding-test|코딩 테스트 접근법]]에 있다.

## 시스템 디자인 면접 7단계

시스템 디자인 면접은 여러 구성 요소로 된 실제 소프트웨어 시스템을 설계하는 힘을 본다. 문제는 네 갈래로 나온다.

| 갈래 | 다루는 것 |
| --- | --- |
| 백엔드·분산 시스템 | 여러 서버·데이터 센터에 걸친 시스템. 백엔드 구조, DB 스키마, 복제, 장애 허용, 메시지 큐, 일관성 모델. **가장 흔하다** |
| API 설계 | 큰 시스템 안의 HTTP API(REST 등)나 컴포넌트의 메서드 |
| 객체 지향 설계 | 클래스·객체와 관계, 클래스 다이어그램, 인터페이스, 디자인 패턴 |
| 프론트엔드 | 복잡한 클라이언트 앱·UI 컴포넌트 구조와 클라이언트-서버 API([[frontend-interview#프론트엔드 시스템 디자인과 RADIO\|RADIO 프레임워크]]) |

단골 백엔드 문제는 URL 단축기(Bitly, [[url-shortener-design|URL 단축기 설계]]), 소셜 미디어(Twitter), 동영상 서비스(YouTube, [[media-processing-pipeline|이미지·동영상 처리 서버 설계]]), 채팅([[chat-system-design|채팅 시스템 설계]]), 파일 공유(Google Drive, Dropbox), 차량 호출([[location-based-service|위치 기반 서비스 설계]]), 사진 공유([[photo-sharing-design|사진 공유 서비스 설계]]), 전자상거래, 채용 포털, 웹 크롤러([[web-crawler-at-scale|대규모 웹 크롤러 설계]])다.

그 밖에 전 세계 채팅(Messenger, WhatsApp), 질문·게시판 서비스(Quora, Reddit), 전 세계 동영상 스트리밍(Netflix), API 속도 제한기, 주변 장소 검색(Yelp), 검색어 자동 완성(type-ahead), 티켓 예매(Ticketmaster)도 자주 나온다.

시스템 디자인 면접에는 정답이 없다. **요구를 묻고, 숫자로 규모를 잡고, 단순한 그림에서 출발해 병목을 하나씩 푸는 과정**을 보여 주는 것이 핵심이다. 대규모 시스템을 직접 만들어 본 지원자는 드물고 면접관도 그것을 안다. 보는 것은 경험이 아니라 **구성 요소에 대한 대화를 이끌고 요구 사항에 비춰 해법을 평가하는 능력**이다. 그래서 준비도 분산 시스템의 기초, 대규모 웹 애플리케이션 구조, 분산 시스템 설계 방법 세 갈래로 하고, 회사마다 다른 면접 방식(Amazon은 리더십 원칙을 섞는다)을 따로 확인한다.

면접 자체도 시대에 따라 바뀌었다. 2000년대 초에는 코딩과 함께 퍼즐형 질문(brain teaser)을 냈지만 실제 프로그래밍과 동떨어져 Google부터 실제 문제를 코드로 풀게 바꿨다. 2000년대 중반 MapReduce와 BigTable로 대규모 시스템의 관행이 자리 잡고 클라우드가 퍼지면서, 2012년 무렵 Facebook이 시스템 디자인을 면접에 넣었고 표준화된 설계 문제가 퍼졌다.

```mermaid
flowchart TB
  n1["1. 요구 사항 확인<br/>무엇을, 누구를 위해, 얼마나 크게?"] --> n2["2. 용량 추정<br/>사용자 수, QPS, 저장량, 대역폭"] --> n3["3. 상위 설계<br/>클라이언트·LB·서버·DB 블록 다이어그램, 데이터 흐름"] --> n4["4. 데이터베이스 설계<br/>데이터 모델, DB 종류, 스키마"]
  n4 --> n5["5. 인터페이스 설계<br/>API 엔드포인트·이벤트, 통신 방식"] --> n6["6. 확장성과 성능<br/>캐시, 인덱스, 샤딩, 복제, CDN"] --> n7["7. 신뢰성과 복원력<br/>단일 장애 지점 찾기와 완화"]
```

| 단계 | 할 일 | 흔한 실수 |
| --- | --- | --- |
| 1. 요구 사항 확인 | 핵심 **기능 요구**(무엇을 하나)와 **비기능 요구**(데이터 양, 가용성, 지연, 규모)를 질문으로 확정한다 | 묻지 않고 바로 그리기 시작한다 |
| 2. 용량 추정 | 사용자 수 → 초당 요청 수 → 저장 공간·메모리 → 계산·네트워크 요구를 어림한다 | 정확한 계산에 시간을 쓴다. 자릿수만 맞으면 된다 |
| 3. 상위 설계 | 클라이언트, 서버, 로드 밸런서, DB 같은 구성 요소를 상자로 그리고 **데이터가 어떻게 흐르는지** 보인다 | 처음부터 복잡한 구조를 그린다 |
| 4. DB 설계 | 데이터를 모델링하고 맞는 DB 종류를 고른 뒤 스키마를 정한다 | 이유 없이 NoSQL이나 SQL을 고른다([[database-selection\|용도별 데이터베이스와 고르는 법]]) |
| 5. 인터페이스 설계 | 구성 요소 사이의 API 엔드포인트나 이벤트 모델을 정하고, REST·GraphQL·gRPC·이벤트 기반 중 통신 방식을 고른다 | API의 입력·출력을 구체적으로 적지 않는다 |
| 6. 확장성·성능 | 수직·수평 확장, 캐시, 인덱스, 비정규화, 샤딩, 복제, CDN 중 병목에 맞는 처방을 낸다 | 병목이 어디인지 말하지 않고 기술 이름만 나열한다 |
| 7. 신뢰성·복원력 | 단일 장애 지점을 찾아 이중화, 장애 조치, 재시도·서킷 브레이커로 영향을 줄인다 | 장애 시나리오를 묻기 전까지 다루지 않는다 |

- 요구 사항은 기능·비기능에 **확장 요구 사항**(지표, 분석, 상태 모니터링처럼 있으면 좋은 것)을 셋째 묶음으로 더해 합의만 하고 일단 미룬다.
- 용량 추정 때는 늘 같은 질문을 던진다. 목표 규모는? 읽기·쓰기 비율은? 초당 요청은? 저장 공간은?
- 데이터 모델은 추정 바로 다음에 잡는다. 데이터 흐름이 드러나기 때문이다. 어떤 개체와 관계가 있나, 테이블은 몇 개인가, NoSQL이 더 맞나를 묻는다. API는 `createUser(name, email): User`처럼 최소한으로 적고, 확장 요구 사항을 다룰 때 다시 돌아온다.
- 병목 점검은 체크리스트로 한다. DB 복제본이 충분한가? 단일 장애 지점은? 샤딩이 필요한가? 캐시의 가용성은 어떻게 지키나? 더 견고하게 만들 곳은?
- 「NoSQL이 그냥 더 낫다」, 「SQL은 확장이 안 된다」 같은 단정을 하지 않는다. 모르는 것은 솔직히 말하고 예시로 근거를 댄다.
- 지원하는 회사의 기술 블로그로 스택과 그 회사가 중요하게 여기는 문제를 미리 읽는다. 면접은 양방향이고, 연차에 따라 기대하는 깊이가 다르다.
- 시작할 때 **아는 것부터 말한다.** 필요한 기능, 예상되는 문제, 예상 트래픽을 먼저 말하면 계획하는 능력이 보이고, 면접관이 잘못된 가정을 일찍 바로잡아 줄 수 있다.
- 각 단계에서 **선택의 이유와 대가**를 말한다. 결정마다 좋은 점과 나쁜 점을 적어도 하나씩 든다. 면접관은 답보다 판단 과정을 본다.
- 끝에는 시스템이 앞으로 어디서 더 나아질 수 있는지(예: 추천·이상 탐지에 머신러닝을 쓰는 지점)를 짧게 덧붙이면, 지금의 해법 너머를 보는 사람이라는 인상을 준다.
- 시간을 나눠 쓴다. 1~3단계에서 전체 그림을 끝내고, 남은 시간에 면접관이 관심 있는 곳을 깊게 판다.
- 설계 체크리스트와 품질 속성은 [[system-design-fundamentals|시스템 설계의 품질 속성과 트레이드오프]], 단골 선택지와 증상별 처방은 [[system-design-choices|시스템 설계의 선택지와 흔한 문제의 해법]], 자주 쓰이는 알고리즘은 [[real-world-algorithms|현실 시스템을 움직이는 알고리즘과 자료구조]]에 있다.

### 준비와 연습, 돋보이는 법

| 단계 | 방법 |
| --- | --- |
| 개념 쌓기 | 설계 강의(Grokking the System Design Interview, Educative의 Scalability & System Design for Developers, AlgoExpert의 SystemsExpert)나 아래 책으로 기초를 잡는다. SystemsExpert는 주니어에게는 맞지만 중·고급 엔지니어에게는 너무 기초적이라는 평이 있다. ByteByteGo는 Alex Xu의 책 내용을 바탕으로 YouTube·뉴스피드·채팅 같은 10여 개 사례를 그림과 함께 다루고, Exponent는 질문 데이터베이스와 모의 면접 영상(일부는 DB 스키마·API까지)을 준다. Grokking the Advanced System Design Interview 같은 심화 과정은 아주 높은 레벨이나 전문 직군이 아니면 필요 없다 |
| 문제 보고 먼저 그려 보기 | 유튜브의 설계 문제·모의 면접 영상(Gaurav Sen 채널 등)을 볼 때 문제만 듣고 **멈춘 뒤** 내 설계를 먼저 스케치하고 나서 풀이를 본다. codemia.io 같은 연습 사이트에서 직접 풀어 본다 |
| 실전 피드백 | 빅테크 면접관 출신에게 유료 모의 면접을 받으면 어디가 맞고 틀렸는지 솔직한 피드백을 얻는다. 비용이 부담되면 시스템 디자인 라운드가 있는 회사 중 덜 가고 싶은 곳에 먼저 지원해 연습하고 피드백을 청한다 |
| 연차에 맞추기 | 시니어는 이미 일에서 설계를 하므로 이론을 다 읽기보다 문제를 많이 풀며 말하는 연습을 한다. 주니어는 일에서 설계를 할 기회가 적어 개념 학습에 시간을 따로 써야 한다. 책을 모두 읽으려면 몇 년이 걸리니 45분짜리 면접 형식에 맞춘 연습과 균형을 잡는다 |

- **내 경험의 일화와 트레이드오프를 섞는다.** 일에서 새 기능의 설계 문서나 장애 회고 문서를 쓰고 리뷰해 봤다면 준비의 절반은 된 셈이다. 그 경험이 답의 근거가 된다.
- **45분 안에 DoorDash나 Twitter 전체를 혼자 설계할 수는 없다.** 세부는 어느 정도 「여기는 이렇게 처리한다고 두자」로 넘기고, 내가 잘 아는 영역으로 대화를 이끈다.

## 더 볼 자료

- [Tech Interview Handbook](https://www.techinterviewhandbook.org/): 코딩 면접 기법, 3개월 학습 계획, 알고리즘 치트시트, [Grind 75](https://www.techinterviewhandbook.org/grind75/), 행동 면접 질문 모음을 모은 공개 가이드.
- [Coding Interview University](https://github.com/jwasham/coding-interview-university): 비전공자가 대기업 SWE 면접에 필요한 CS를 몇 달에 걸쳐 따라가는 체크리스트형 학습 계획. 주제별 구현 목록과 진행 방식은 [[coding-interview-university|Coding Interview University 학습 계획]]에 있다.
- [Tech Interview for developer](https://gyoogle.dev/blog/): 신입 개발자용 전공 지식·기술 면접 정리. 알고리즘, 컴퓨터 과학, 디자인 패턴, 언어, 웹, 리눅스를 주제별로 훑을 수 있어 CS 전반의 뼈대를 잡는 데 쓴다. 2022년 이후 갱신이 멈췄으므로 모르는 부분과 최신 내용은 공식 문서로 보완한다. 이런 정리 자료와 공식 문서, Q&A 형식으로 적어 둔 자기 프로젝트 설명을 AI에 함께 주면 맞춤 예상 질문을 뽑을 수 있다.
- [System Design Primer](https://github.com/donnemartin/system-design-primer): 시스템 설계 개념(확장성, 일관성, 캐시, DB, 비동기)과 면접 예제를 모은 공개 저장소. 플래시 카드와 문제별 풀이가 있다. 가장 방대해서 시간이 넉넉할 때 맞다.
- [System Design in a Hurry](https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction): 면접 진행 방식, 핵심 개념·기술, 단골 문제의 설계 결정을 짧게 정리한 무료 가이드.
- [System Design Roadmap](https://roadmap.sh/system-design): 시스템 설계 주제를 순서대로 잇고 글·영상을 연결한 학습 지도.
- [System Design: an interactive course](https://designed-to-scale.vercel.app/): 서비스를 키워 가는 과정을 단계별로 보여 주는 인터랙티브 입문 코스.
- [awesome-system-design](https://github.com/madd86/awesome-system-design): 시스템 설계 글·영상·사례를 모은 무료 목록.
- 시스템 설계 책: 『데이터 중심 애플리케이션 설계』(Martin Kleppmann), 『Designing Distributed Systems』(Brendan Burns), 『엔터프라이즈 애플리케이션 아키텍처 패턴』(Martin Fowler), 『Software Architecture Patterns』(Mark Richards), 『가상 면접 사례로 배우는 대규모 시스템 설계 기초』(System Design Interview, Alex Xu), 『Design Patterns for Cloud Native Applications』(Kasun Indrasiri, Sriskandarajah Suhothayan).
- [System Design Cheatsheet](https://gist.github.com/vasanthk/485d1c25737e8e72759f): 면접 직전 복습용 요약. [System Design Interview](https://github.com/checkcheckzz/system-design-interview)는 팁, 주제별 글, 빅테크 엔지니어링 블로그 링크 모음이다.
- [Front End Interview Handbook](https://www.frontendinterviewhandbook.com/): 프론트엔드 면접 유형별 자료([[frontend-interview|프론트엔드 면접 유형과 준비법]]).
- [블록체인 개발자 면접 오픈북](https://hamait.tistory.com/1054): 블록체인(비트코인·이더리움·하이퍼레저), 합의 알고리즘, 분산 시스템, 암호학, 언어별 심화 질문 목록.
- [데이터 사이언스 인터뷰 질문 모음집](https://zzsza.github.io/data/2018/02/17/datascience-interivew-questions/): 통계·수학, 분석 일반, 머신러닝·딥러닝, 추천 시스템, DB, 시각화, 분산 처리, 개인정보까지 데이터 직군 면접 질문을 분야별로 모은 목록.
- [서로 성장하는 기술 면접 만들기](https://hiddenest.dev/good-tech-interview): 면접관 입장에서 평가 기준과 과제를 설계하는 과정을 다룬 시리즈.

## 전화 면접 전 다섯 가지 연습

Steve Yegge가 제시한 다섯 영역을 다음 문제로 연습할 수 있다.

1. 짧은 함수를 작성하고 빈 입력에서 결과를 확인한다.
2. 주차장 요금 계산을 객체로 설계하고 할인 정책이 바뀔 때 수정할 곳을 짚는다.
3. 로그에서 오류가 난 줄만 골라 상태 코드별 건수를 집계한다.
4. 목록과 해시 테이블에서 특정 값을 찾는 비용을 비교한다.
5. 정수의 특정 비트가 켜졌는지 마스크로 확인한다.

[전화 면접에서 확인할 다섯 영역](https://sites.google.com/site/steveyegge2/five-essential-phone-screen-questions)

## 정리

- 기술 면접은 코딩, 시스템 디자인, OOD, 행동 면접으로 나뉘고 보는 능력이 각각 다르다.
- 준비는 남은 시간을 계산해 우선순위 높은 주제(배열·문자열, 트리·그래프)부터, 공부와 연습을 붙여서 한다. 3개월·주 11시간이 넉넉한 기준이다.
- 코딩 인터뷰는 질문 명확화 → 접근 논의 → 말하며 코딩 → 테스트 순서로 진행하고, 끝났다고 선언하기 전에 스스로 검증한다.
- 시스템 디자인은 요구 확인 → 용량 추정 → 상위 설계 → DB → 인터페이스 → 확장성 → 신뢰성 순으로 진행한다.
- 모든 단계에서 트레이드오프를 말로 설명한다.

관련 노트: [[coding-interview-rubric|코딩 인터뷰 평가 기준]], [[coding-interview-self-rubric|코딩 인터뷰 자기 채점표]], [[frontend-interview|프론트엔드 면접 유형과 준비법]], [[coding-test|코딩 테스트 접근법]], [[behavioral-interview-questions|인성 면접 준비]], [[system-design-fundamentals|시스템 설계의 품질 속성과 트레이드오프]], [[system-design-choices|시스템 설계의 선택지와 흔한 문제의 해법]], [[ood-interview-approach|객체 지향 설계 면접: 풀이 순서와 반복되는 설계 부품]], [[coding-interview-university|Coding Interview University 학습 계획]]
