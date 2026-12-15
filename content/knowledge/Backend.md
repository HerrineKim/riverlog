---
title: "Backend"
concept: "Backend"
summary: "클라이언트의 요청을 받아 비즈니스 로직을 처리하고 데이터를 저장·제공하는 서버 쪽 개발 지식 모음."
tags: ["backend", "http", "api", "database"]
source: mixed
date: "2026-11-26"
readingOrder:
  - { label: "웹 기초", topics: ["Web-Basics"] }
  - { label: "프레임워크", topics: ["Express", "NestJS", "Django"] }
  - { label: "데이터", topics: ["Databases"] }
  - { label: "아키텍처", topics: ["System-Architecture"] }
---

백엔드는 HTTP 요청을 받아 사용자를 인증하고 입력을 검증한다. 요청에 따라 데이터를 저장하거나 조회한 뒤 결과를 돌려준다.

HTTP와 REST를 익힌 뒤 Express에서 미들웨어, 라우터, 서비스를 나눠 보자. NestJS에서는 데코레이터와 의존성 주입으로 같은 역할을 어떻게 나누는지 비교해 볼 수 있다.

## 하위 주제

먼저 전체 지도를 보려면 [백엔드 개발자가 알아야 할 것](Backend/backend-developer-roadmap.md): 인터넷·HTTP·DB·API 스타일·배포·보안까지 영역별 핵심 질문과 관련 노트.

테스트 전략은 [백엔드 테스트: 범위, 대역, 구조, 자동화](/knowledge/dictionary/backend/backend-testing): 프레임워크 없는 단위 테스트, Testcontainers·LocalStack, 테스트 구조와 CI 자동화.

### [Web-Basics](Backend/Web-Basics.md)

- [웹 앱의 요청·응답 구조](/knowledge/dictionary/backend/web-basics/http-web-architecture)
- [REST API 설계](/knowledge/dictionary/backend/web-basics/rest-api)
- [API 아키텍처 스타일: SOAP·REST·GraphQL·gRPC·WebSocket·Webhook](/knowledge/dictionary/backend/web-basics/api-architectural-styles)
- [GraphQL](/knowledge/dictionary/backend/web-basics/graphql)
- [gRPC](/knowledge/dictionary/backend/web-basics/grpc)
- [웹훅과 폴링](/knowledge/dictionary/backend/web-basics/webhook)
- [API 페이지네이션](/knowledge/dictionary/backend/web-basics/api-pagination)
- [API 테스트의 종류](/knowledge/dictionary/backend/web-basics/api-testing)
- [CORS](/knowledge/dictionary/backend/web-basics/cors)
- [API 보안 체크리스트](/knowledge/dictionary/backend/web-basics/api-security)
- [API 키와 HMAC 요청 서명](/knowledge/dictionary/backend/web-basics/api-request-signing)
- [세션 기반 인증과 토큰 기반 인증](/knowledge/dictionary/backend/web-basics/session-vs-token-auth)
- [2단계 인증: TOTP와 패스키](/knowledge/dictionary/backend/web-basics/two-factor-totp-passkey)
- [비밀번호 저장과 비밀번호 관리자](/knowledge/dictionary/backend/web-basics/password-storage)
- [인코딩·암호화·해시·토큰화와 디지털 서명](/knowledge/dictionary/backend/web-basics/encoding-encryption-hashing)
- [Base64 인코딩](/knowledge/dictionary/backend/web-basics/base64-encoding)
- [텔레그램 미니앱 인증 흐름](/knowledge/dictionary/backend/web-basics/telegram-mini-app-auth)
- [웹 서버, WAS, 그리고 Nginx](/knowledge/dictionary/backend/web-basics/web-server-and-nginx)
- [스프링의 싱글톤 빈과 요청 스레드](/knowledge/dictionary/backend/web-basics/spring-singleton-thread-safety)
- [스프링 애플리케이션 설계: DI, 프록시 트랜잭션, 멀티모듈, WebFlux](/knowledge/dictionary/backend/web-basics/spring-application-design)

### [Express](Backend/Express.md)

- [Express 라우팅과 CRUD API](/knowledge/dictionary/backend/express/routing-crud)
- [Express 미들웨어](/knowledge/dictionary/backend/express/express-middleware)
- [Express 싱글톤 패턴과 서비스 패턴](/knowledge/dictionary/backend/express/singleton-service-pattern)
- [Express 프로젝트 구조: 3계층, 이벤트, DI, 로더](/knowledge/dictionary/backend/express/express-project-architecture)
- [Koa: 미들웨어만 남긴 Node.js 웹 프레임워크](/knowledge/dictionary/backend/express/koa)
- [Node.js 런타임과 OS 차이 다루기](/knowledge/dictionary/backend/express/nodejs-runtime)
- [Node.js 메모리 구조와 튜닝](/knowledge/dictionary/backend/express/nodejs-memory-tuning)
- [Node.js 권한 모델](/knowledge/dictionary/backend/express/nodejs-permission-model)
- [Node.js 스트림: 데이터를 조각으로 흘려 처리하기](/knowledge/dictionary/backend/express/node-streams)

### NestJS

- [NestJS](Backend/NestJS.md): TypeScript 기반 구조화 프레임워크. Controller·Provider·Module, 요청 생명주기(미들웨어·파이프·인터셉터·필터), DTO, Repository, JWT 인증, Swagger, 파일 업로드

### Django

- [Django](Backend/Django.md): Python 풀스택 프레임워크. MTV, URL·템플릿, Model·ORM, 관계, Form, 인증, Admin

### [Databases](Backend/Databases.md)

RDB와 NoSQL 중 무엇을 고를지는 [데이터베이스 모델](/knowledge/dictionary/computer-science/database/database-models)에서 먼저 본다.

- [SQL 기초](/knowledge/dictionary/backend/databases/sql-basics)
- [용도별 데이터베이스와 고르는 법](/knowledge/dictionary/backend/databases/database-selection)
- [DB 내부 구조: 쿼리 실행과 인덱스 자료 구조](/knowledge/dictionary/backend/databases/database-internals)
- [인덱스 설계와 쿼리 튜닝](/knowledge/dictionary/backend/databases/index-design)
- [DB 커넥션 풀](/knowledge/dictionary/backend/databases/connection-pool)
- [데이터베이스 확장과 성능 최적화](/knowledge/dictionary/backend/databases/database-scaling)
- [데이터베이스 샤딩](/knowledge/dictionary/backend/databases/database-sharding)
- [분산 환경의 고유 ID 생성](/knowledge/dictionary/backend/databases/distributed-unique-id)
- [JPA와 영속성 컨텍스트](/knowledge/dictionary/backend/databases/jpa-persistence-context)
- [MongoDB 시작하기와 CRUD](/knowledge/dictionary/backend/databases/mongodb): Atlas 설정, 기본 CRUD, Mongoose
- [Prisma: 커서로 이전·다음 항목 찾기와 CLI](/knowledge/dictionary/backend/databases/prisma)
- [Flyway로 DB 마이그레이션 관리하기](/knowledge/dictionary/backend/databases/flyway)
- [Redis](/knowledge/dictionary/backend/databases/redis)
- [와이드 컬럼 DB와 대규모 메시지 저장](/knowledge/dictionary/backend/databases/wide-column-database)
- [블록·파일·오브젝트 스토리지](/knowledge/dictionary/backend/databases/block-file-object-storage)
- [검색엔진의 원리: 역인덱스와 랭킹](/knowledge/dictionary/backend/databases/search-engine-basics)
- [Elasticsearch와 ELK 스택](/knowledge/dictionary/backend/databases/elasticsearch)
- [Elasticsearch 검색: 매핑·분석기·Query DSL](/knowledge/dictionary/backend/databases/elasticsearch-search)
- [웹 검색엔진의 동작: 크롤링, 색인, 랭킹, 질의 처리](/knowledge/dictionary/backend/databases/web-search-engine)

### [System-Architecture](Backend/System-Architecture.md)

**기초·품질 속성**

- [System Design Primer 개념 지도](/knowledge/dictionary/backend/system-architecture/system-design-primer)
- [웹 확장성의 구성 요소: 한 장으로 보는 웹 아키텍처](/knowledge/dictionary/backend/system-architecture/web-scalability-components)
- [시스템 설계의 품질 속성과 트레이드오프](/knowledge/dictionary/backend/system-architecture/system-design-fundamentals)
- [시스템 설계의 선택지와 흔한 문제의 해법](/knowledge/dictionary/backend/system-architecture/system-design-choices)
- [대규모 서비스 기술 스택 해부](/knowledge/dictionary/backend/system-architecture/big-tech-stack-anatomy)
- [개발자 머피의 법칙: 백엔드 방어 체크리스트](/knowledge/dictionary/backend/system-architecture/backend-murphys-law)

**확장·성능·캐시**

- [로드 밸런서](/knowledge/dictionary/backend/system-architecture/load-balancer)
- [캐시 전략: 계층, 읽기·쓰기 패턴, 교체 정책, 장애 패턴](/knowledge/dictionary/backend/system-architecture/caching-strategies)
- [캐시 클러스터 운영과 장애 대응](/knowledge/dictionary/backend/system-architecture/cache-cluster-operations)
- [백엔드 지연 시간 줄이기: 숫자 감각과 기법](/knowledge/dictionary/backend/system-architecture/backend-latency-optimization)
- [빠르고 유지보수하기 좋은 DB 조회 패턴](/knowledge/dictionary/backend/system-architecture/db-fetching-patterns)
- [비동기 서버의 이벤트 루프와 Reactor 패턴](/knowledge/dictionary/backend/system-architecture/event-loop-server)
- [대기열 시스템(가상 대기실) 설계](/knowledge/dictionary/backend/system-architecture/virtual-waiting-room)

**분산·메시징·데이터**

- [분산 시스템의 시간과 장애: 8가지 착각부터 논리 시계까지](/knowledge/dictionary/backend/system-architecture/distributed-time-and-failure)
- [고전 분산 시스템 설계: GFS, MapReduce, Bigtable, Chubby, Dynamo](/knowledge/dictionary/backend/system-architecture/classic-distributed-systems)
- [분산 시스템의 통신·데이터 흐름 패턴](/knowledge/dictionary/backend/system-architecture/distributed-system-patterns)
- [메시지 큐와 Kafka](/knowledge/dictionary/backend/system-architecture/message-queue-kafka)
- [Kafka 운영: 복제, 컨슈머 그룹, 튜닝, 모니터링](/knowledge/dictionary/backend/system-architecture/kafka-operations)
- [분산 트랜잭션: 2PC와 사가](/knowledge/dictionary/backend/system-architecture/distributed-transaction)
- [이벤트 기반 아키텍처 설계](/knowledge/dictionary/backend/system-architecture/event-driven-architecture)
- [데이터 관리 패턴: CDC, 이벤트 소싱, CQRS, 최종 일관성](/knowledge/dictionary/backend/system-architecture/distributed-data-patterns)

**복원력·가용성**

- [대규모 트래픽에서 서비스를 지키는 설계](/knowledge/dictionary/backend/system-architecture/high-traffic-resilience)
- [장애 확산을 막는 복원력 패턴](/knowledge/dictionary/backend/system-architecture/resiliency-patterns)
- [고가용성 이중화 구조와 장애 감지](/knowledge/dictionary/backend/system-architecture/high-availability-redundancy)

**아키텍처 스타일**

- [소프트웨어 아키텍처 패턴](/knowledge/dictionary/backend/system-architecture/software-architecture-patterns)
- [도메인 주도 설계(DDD)](/knowledge/dictionary/backend/system-architecture/domain-driven-design)
- [마이크로서비스 아키텍처](/knowledge/dictionary/backend/system-architecture/microservices-architecture)
- [클라우드 설계 패턴](/knowledge/dictionary/backend/system-architecture/cloud-design-patterns)
- [아키텍처와 API 계층의 진화: 모놀리스에서 페더레이션까지](/knowledge/dictionary/backend/system-architecture/api-layer-evolution)
- [API 게이트웨이](/knowledge/dictionary/backend/system-architecture/api-gateway)
- [BFF (Backend For Frontend)](/knowledge/dictionary/backend/system-architecture/bff)

**보안**

- [보안 시스템 설계: 원칙과 민감 데이터 관리](/knowledge/dictionary/backend/system-architecture/secure-system-design)
- [권한 시스템 설계: ACL, RBAC, ABAC](/knowledge/dictionary/backend/system-architecture/access-control-models)
- [인증·인가 로직은 어디에 두나](/knowledge/dictionary/backend/system-architecture/auth-placement)

**사례별 설계**

- [결제 시스템 설계: 흐름, 멱등성, 대사, 핫스팟 계정](/knowledge/dictionary/backend/system-architecture/payment-system)
- [카드 결제망과 간편결제](/knowledge/dictionary/backend/system-architecture/card-payment-network)
- [자금 이동: 청산과 결제](/knowledge/dictionary/backend/system-architecture/money-movement)
- [알림 시스템 설계: 푸시·이메일·SMS와 실시간 메시지 전달](/knowledge/dictionary/backend/system-architecture/notification-system)
- [채팅 시스템 설계: 연결, 접속 상태, 메시지 전달](/knowledge/dictionary/backend/system-architecture/chat-system-design)
- [뉴스 피드 설계: 연결, 활동, 팬아웃](/knowledge/dictionary/backend/system-architecture/news-feed-design)
- [사진 공유 서비스 설계: 메타데이터, 저장, 샤딩](/knowledge/dictionary/backend/system-architecture/photo-sharing-design)
- [실시간 웹소켓 서버 설계](/knowledge/dictionary/backend/system-architecture/realtime-websocket-server)
- [위치 기반 서비스 설계: 지오해시, 쿼드트리, 지도](/knowledge/dictionary/backend/system-architecture/location-based-service): 격자 색인, 지오해시·쿼드트리, 지도 타일
- [라이브 스트리밍의 구조: 인코딩, 세그먼트, ABR, CDN](/knowledge/dictionary/backend/system-architecture/live-streaming)
- [이미지·동영상 처리 서버 설계](/knowledge/dictionary/backend/system-architecture/media-processing-pipeline)
- [동영상 스트리밍 서비스 설계: Netflix·YouTube](/knowledge/dictionary/backend/system-architecture/video-streaming-design)
- [실시간 공동 편집: OT와 CRDT](/knowledge/dictionary/backend/system-architecture/collaborative-editing)
- [Cloudflare Durable Objects와 액터 모델](/knowledge/dictionary/backend/system-architecture/durable-objects)
- [대규모 웹 크롤러 설계](/knowledge/dictionary/backend/system-architecture/web-crawler-at-scale)
- [URL 단축기 설계](/knowledge/dictionary/backend/system-architecture/url-shortener-design)
- [실시간 트렌딩과 Top-K 집계](/knowledge/dictionary/backend/system-architecture/trending-topics)
- [멀티플레이 게임 서버 설계: 턴제 비동기와 실시간](/knowledge/dictionary/backend/system-architecture/multiplayer-game-server)

배포·운영 자동화는 [DevOps](/knowledge/dictionary/devops)에서 다룬다. 이론적 배경은 [[Computer-Science/Network|네트워크]]와 [[Computer-Science/Database|데이터베이스]] 노트에 있다.
