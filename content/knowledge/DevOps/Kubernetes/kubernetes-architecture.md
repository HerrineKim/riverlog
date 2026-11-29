---
title: "쿠버네티스 구조와 핵심 개념"
concept: "Kubernetes Architecture"
summary: "쿠버네티스는 원하는 상태를 선언하면 컨트롤 플레인이 노드의 컨테이너를 그 상태로 계속 맞추는 오케스트레이터다. 컨트롤 플레인(API 서버·etcd·스케줄러·컨트롤러 매니저)과 노드(kubelet·kube-proxy·런타임)의 역할, 파드와 워크로드 리소스, 서비스 네 가지 유형, 쿠버네티스 디자인 패턴, 자주 쓰는 kubectl 명령, 생태계 도구 지도를 정리한다."
tags: ["devops", "kubernetes", "infra", "container", "design-pattern"]
source: other
date: "2026-10-31"
sources: ["https://bytebytego.com/guides/what-is-k8s-kubernetes", "https://bytebytego.com/guides/top-4-kubernetes-service-types-in-one-diagram", "https://bytebytego.com/guides/top-10-k8s-design-patterns", "https://bytebytego.com/guides/the-ultimate-kubernetes-command-cheatsheet", "https://bytebytego.com/guides/kubernetes-periodic-table", "https://bytebytego.com/guides/kubernetes-tools-ecosystem", "https://bytebytego.com/guides/kubernetes-tools-stack-wheel", "https://kubernetes.io/docs/concepts/overview/components/", "https://kubernetes.io/docs/concepts/services-networking/service/", "https://subicura.com/2019/05/19/kubernetes-basic-1.html", "https://coffeewhale.com/k8s/network/2019/04/19/k8s-network-01/", "https://buttondown.com/nelhage/archive/two-reasons-kubernetes-is-so-complex/", "https://github.com/fru1tworld/cs-basic/blob/main/interview/infrastructure/kubernetes.md", "https://github.com/remotty/documents.docker.co.kr", "https://docs.redhat.com/en/documentation/openshift_container_platform/", "https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview", "https://blog.2dal.com/2017/03/07/kubernetes/", "http://slides.com/subicura/coreos-study#/", "http://manseok.blogspot.kr/2014/10/coreos.html", "http://www.moreagile.net/2014/07/docker-coreos.html", "http://felixblog.tistory.com/110", "http://blog.llogs.org/?p=102", "http://www.moreagile.net/2014/05/ContainersAtScale.html"]
---

> ByteByteGo의 System Design 101 가이드 「[What is Kubernetes (k8s)?](https://bytebytego.com/guides/what-is-k8s-kubernetes)」, 「[Top 4 Kubernetes Service Types](https://bytebytego.com/guides/top-4-kubernetes-service-types-in-one-diagram)」, 「[Top 10 Kubernetes Design Patterns](https://bytebytego.com/guides/top-10-k8s-design-patterns)」, 「[Kubernetes Command Cheatsheet](https://bytebytego.com/guides/the-ultimate-kubernetes-command-cheatsheet)」, 「[Kubernetes Periodic Table](https://bytebytego.com/guides/kubernetes-periodic-table)」, 「[Kubernetes Tools Ecosystem](https://bytebytego.com/guides/kubernetes-tools-ecosystem)」, 「[Kubernetes Tools Stack Wheel](https://bytebytego.com/guides/kubernetes-tools-stack-wheel)」을 바탕으로, 구성 요소는 쿠버네티스 공식 문서로 확인해 재구성한 노트다. 파드 생성 흐름은 「[쿠버네티스 시작하기 - 쿠버네티스란 무엇인가?](https://subicura.com/2019/05/19/kubernetes-basic-1.html)」, 파드 네트워킹은 「[쿠버네티스 네트워킹 이해하기#1: Pods](https://coffeewhale.com/k8s/network/2019/04/19/k8s-network-01/)」, 복잡성의 이유는 「[Two reasons Kubernetes is so complex](https://buttondown.com/nelhage/archive/two-reasons-kubernetes-is-so-complex/)」로, 구성 요소의 동작(API 서버 처리 단계, etcd 쿼럼, 스케줄링 단계, 컨트롤러, CRI)은 fru1tworld/cs-basic 모의 면접 질문 목록의 「[Kubernetes](https://github.com/fru1tworld/cs-basic/blob/main/interview/infrastructure/kubernetes.md)」 항목을 공식 문서로 확인해 보강했다. 배포판과 관리형 서비스의 비교는 오픈 컨테이너 코리아 밋업 발표 「[k8s / OpenShift / GKE](https://github.com/remotty/documents.docker.co.kr)」를 Red Hat·Google Cloud 문서로 최신화해 보강했다. 역사와 컨테이너 전용 OS는 「[Kubernetes](https://blog.2dal.com/2017/03/07/kubernetes/)」, 「[CoreOS 스터디](http://slides.com/subicura/coreos-study#/)」, 「[가벼운 리눅스 CoreOS](http://manseok.blogspot.kr/2014/10/coreos.html)」, 「[Docker 전용 경량 리눅스 CoreOS](http://www.moreagile.net/2014/07/docker-coreos.html)」, 「[Windows PC에 CoreOS, Docker 설치하기 (1)](http://felixblog.tistory.com/110)」, 「[QEMU 환경에서 CoreOS 구동하기](http://blog.llogs.org/?p=102)」, 「[구글의 클라우드 컴퓨팅 아키텍처](http://www.moreagile.net/2014/05/ContainersAtScale.html)」를 공식 문서로 최신화해 보강했다.

## 쿠버네티스란

**쿠버네티스(Kubernetes, k8s)는 컨테이너의 배포·확장·복구를 자동화하는 오케스트레이터다.** 사용자는 "이 이미지로 파드 3개"처럼 **원하는 상태(desired state)** 를 선언하고, 쿠버네티스는 실제 상태가 그와 다르면 계속 맞춘다. 파드가 죽으면 다시 띄우고, 노드가 사라지면 다른 노드에 옮긴다. 구글의 사내 시스템 Borg에서 나왔고 지금은 CNCF가 관리한다. 컨테이너와 오케스트레이션이 왜 필요한지는 [[vm-vs-container|VM과 컨테이너]]에 있다.

## 클러스터 구조

```mermaid
flowchart TB
  subgraph cp["컨트롤 플레인"]
    api["kube-apiserver"]
    api --- etcd["etcd (클러스터 상태 저장)"]
    api --- sch["kube-scheduler (파드 → 노드 배정)"]
    api --- cm["kube-controller-manager (상태 맞추기)"]
  end
  clients["kubectl, 다른 모든 구성 요소"] --> api
  cp ---|"API 호출"| w1["노드 1<br/>kubelet<br/>kube-proxy<br/>컨테이너 런타임<br/>파드 파드"]
  cp ---|"API 호출"| w2["노드 2<br/>kubelet<br/>kube-proxy<br/>컨테이너 런타임<br/>파드"]
  cp ---|"API 호출"| wn["노드 N<br/>..."]
```

| 위치 | 구성 요소 | 역할 |
| --- | --- | --- |
| 컨트롤 플레인 | kube-apiserver | 클러스터의 유일한 관문. 모든 조회·변경은 API 서버를 거친다 |
| | etcd | 클러스터의 모든 상태를 저장하는 분산 키-값 저장소. 백업 대상 1순위 |
| | kube-scheduler | 아직 노드가 정해지지 않은 파드를 보고, 자원 요청·제약 조건에 맞는 노드를 고른다 |
| | kube-controller-manager | 노드·잡·EndpointSlice·서비스 계정 등 컨트롤러를 돌려 실제 상태를 원하는 상태로 맞춘다 |
| | cloud-controller-manager | 로드 밸런서·디스크처럼 클라우드 자원과 연결한다(클라우드에서만) |
| 노드 | kubelet | 노드마다 도는 에이전트. 배정된 파드의 컨테이너가 실제로 실행 중인지 확인한다 |
| | kube-proxy | 서비스 주소로 온 트래픽을 알맞은 파드로 보내는 네트워크 규칙을 관리한다 |
| | 컨테이너 런타임 | 컨테이너를 실제로 실행한다(containerd, CRI-O 등 CRI 구현체) |

운영 환경에서는 컨트롤 플레인을 여러 대에 나눠 두고 노드도 여러 대로 구성해 장애를 견딘다. 관리형 쿠버네티스(EKS·GKE·AKS)는 컨트롤 플레인을 클라우드가 맡는다.

### 구성 요소의 동작

**kube-apiserver**는 상태를 갖지 않는 REST 서버다. 요청 하나는 다음 단계를 거쳐 etcd에 저장되고, 저장된 변경은 watch로 구독 중인 컨트롤러·스케줄러·kubelet에 스트리밍된다. 여러 대를 띄워 로드 밸런서 뒤에 둘 수 있다.

```mermaid
flowchart TB
  a["요청"] --> b["인증<br/>누구인가: 인증서·토큰·OIDC"]
  b --> c["인가<br/>할 수 있나: RBAC"]
  c --> d["변경 어드미션<br/>기본값 주입, 사이드카 주입"]
  d --> e["스키마 검증"]
  e --> f["검증 어드미션<br/>정책 검사"]
  f --> g["etcd 저장"]
  g --> h["watch 중인 구성 요소에 이벤트 전달"]
```

인증·인가의 세부는 [[kubernetes-security|쿠버네티스 보안]]에 있다.

**etcd**는 Raft 합의로 복제되는 키-값 저장소다. 쓰기는 과반수(quorum)가 기록해야 확정되므로 멤버는 3·5대처럼 홀수로 두고, 3대면 1대, 5대면 2대 장애까지 견딘다. 과반수를 잃으면 클러스터 상태를 바꿀 수 없다(이미 떠 있는 파드는 계속 돈다). etcd에는 모든 오브젝트와 Secret이 들어 있어, etcd를 잃으면 클러스터 정의 전체를 잃는다. 그래서 정기 스냅숏 백업이 클러스터 복구의 마지막 수단이다. 백업·복구 명령은 [[kubernetes-operations|쿠버네티스 운영]]에 있다.

**kube-scheduler**는 `spec.nodeName`이 빈 파드를 하나씩 골라 노드를 정한다.

| 단계 | 하는 일 | 예 |
| --- | --- | --- |
| 필터링(Filtering) | 파드를 놓을 수 **없는** 노드를 걸러 낸다 | 남은 자원이 requests보다 적음, nodeSelector·어피니티 불일치, 톨러레이션 없는 테인트, 포트 충돌 |
| 점수 매기기(Scoring) | 남은 후보에 플러그인별 점수를 매겨 가장 높은 노드를 고른다 | 자원 균형, 이미지가 이미 있는 노드, 선호 어피니티, 토폴로지 분산 |
| 바인딩(Binding) | 고른 노드를 API 서버에 기록한다 | 이후 그 노드의 kubelet이 실행 |

후보가 하나도 없으면 파드는 Pending으로 남고, 우선순위가 높으면 낮은 파드를 밀어내는 선점(preemption)을 시도한다. 배치 조건을 거는 방법은 [[kubernetes-scheduling-resources|쿠버네티스 스케줄링과 자원 관리]]에 있다.

**kube-controller-manager**는 여러 컨트롤러를 한 프로세스로 묶어 돌린다.

| 컨트롤러 | 맞추는 상태 |
| --- | --- |
| Deployment · ReplicaSet | ReplicaSet 생성·교체, 파드 수를 replicas에 맞춤 |
| StatefulSet · DaemonSet · Job · CronJob | 각 워크로드의 파드 생성 규칙 |
| Node | 노드 하트비트 감시, 응답 없는 노드에 테인트를 붙여 파드 축출 |
| EndpointSlice | 서비스 셀렉터에 맞고 Ready인 파드 주소 목록 갱신 |
| ServiceAccount · Namespace | 기본 서비스 계정 생성, 지운 네임스페이스의 리소스 정리 |
| 가비지 컬렉터 | ownerReference가 가리키는 주인이 사라진 오브젝트 삭제 |

**cloud-controller-manager**는 클라우드 API에 의존하는 컨트롤러를 따로 떼어 낸 것이다. LoadBalancer 서비스가 생기면 클라우드 로드 밸런서를 만들고(서비스 컨트롤러), 노드가 클라우드에서 사라졌는지 확인해 노드 오브젝트를 지우고(노드 컨트롤러), VPC 라우팅을 설정한다(라우트 컨트롤러). 클라우드마다 구현을 따로 두므로 쿠버네티스 본체에 클라우드별 코드가 없다.

**kubelet**은 API 서버에서 자기 노드에 배정된 파드 명세를 받아 CRI로 런타임에 컨테이너 생성을 맡기고, 프로브를 실행하고, 파드·노드 상태를 API 서버에 보고한다. 컨테이너가 죽으면 restartPolicy에 따라 다시 띄운다. API 서버 없이 노드의 매니페스트 디렉터리(`/etc/kubernetes/manifests`)만 보고 띄우는 **스태틱 파드**도 있는데, kubeadm은 컨트롤 플레인 구성 요소를 이 방식으로 띄운다.

**CRI(Container Runtime Interface)** 는 kubelet이 런타임을 부르는 gRPC 규격이다. 쿠버네티스 1.24에서 Docker 엔진용 어댑터(dockershim)가 제거되어, 지금은 CRI를 직접 구현한 런타임을 쓴다. Docker로 빌드한 이미지도 OCI 표준 이미지라 그대로 돈다.

| 런타임 | 특징 |
| --- | --- |
| containerd | Docker에서 떼어 낸 범용 런타임. CRI 플러그인 내장. EKS·GKE·AKS의 기본 |
| CRI-O | 쿠버네티스 전용으로 만든 최소 런타임. 쿠버네티스 버전과 함께 릴리스된다. OpenShift의 기본 |

두 런타임 모두 실제 컨테이너 생성은 runc 같은 OCI 저수준 런타임에 맡긴다. kube-proxy와 CNI는 [[kubernetes-networking|쿠버네티스 네트워킹]]에 있다.

### 조정 루프: 쿠버네티스의 기본 동작

```mermaid
flowchart TB
  desired["원하는 상태<br/>(etcd에 저장된 선언)"] -->|"비교"| actual["실제 상태<br/>(노드가 보고)"]
  actual -->|"다르면"| act["컨트롤러가 행동<br/>(파드 생성·삭제·재시작)"]
  act -->|"다시 비교 (무한 반복)"| desired
```

명령형으로 "파드를 하나 띄워라"가 아니라 선언형으로 "파드는 3개여야 한다"고 쓰는 이유가 이 루프다. 이 원리를 사용자 정의 리소스로 넓힌 것이 아래 디자인 패턴의 컨트롤러·오퍼레이터 패턴이다.

구성 요소끼리는 서로 직접 부르지 않는다. 모두 API 서버를 통해 etcd의 상태를 읽고 쓰며, 자기가 맡은 오브젝트만 지켜본다(watch). 파드 하나가 뜨는 과정도 그렇다.

```mermaid
flowchart TB
  a["kubectl apply (Deployment)"] --> b["API 서버"]
  b --> c["etcd에 저장"]
  c --> d["Deployment 컨트롤러: #quot;ReplicaSet이 없네#quot;"]
  d -->|"ReplicaSet 생성"| e["ReplicaSet 컨트롤러: #quot;파드가 모자라네#quot;"]
  e -->|"노드 미지정 파드 생성"| f["스케줄러: #quot;노드 미지정 파드가 있네#quot;"]
  f -->|"자원·조건에 맞는 노드를 적어 넣음"| g["그 노드의 kubelet: #quot;내게 배정된 파드가 있네#quot;"]
  g --> h["런타임으로 컨테이너 실행, 상태 보고"]
```

새 기능을 넣어도 "상태를 지켜보고 맞추는 컨트롤러 하나"를 더하는 것으로 끝나는 구조라 확장이 쉽다.

### 왜 이렇게 복잡한가

쿠버네티스의 복잡함은 우연이 아니라 목표에서 나온다.

| 이유 | 결과 |
| --- | --- |
| **클러스터의 운영체제 커널**을 지향한다. OS가 한 컴퓨터의 하드웨어를 추상화하듯, 데이터 센터 전체를 어떤 앱이든 올릴 수 있게 추상화하려 한다 | 범용성·이식성을 위해 플러그인 지점과 설정 항목이 아주 많다. Heroku 같은 앱 플랫폼이 아니라 인프라 전체를 정의하는 도구에 가깝다 |
| **모든 것이 제어 루프**다 | 부분 실패에 강하고 스스로 복구된다. 대신 오류가 늦게 드러난다. 오브젝트 생성은 성공했는데 자원 부족·이미지 오타로 파드가 영영 뜨지 않는 식이라, 원인을 이벤트(`kubectl describe`, `kubectl get events`)에서 찾아야 한다. 상태 전이를 다 구현하지 않은 오퍼레이터는 변경이 영원히 반영되지 않을 수도 있다 |

그래서 서비스 몇 개를 띄우는 정도라면 관리형 컨테이너 서비스(ECS, Cloud Run 등)나 PaaS가 더 단순할 수 있다([[startup-infra-decisions|스타트업 인프라 선택 원칙]]).

## 파드와 워크로드 리소스

**파드(Pod)는 쿠버네티스가 다루는 가장 작은 단위다.** 컨테이너 하나 이상의 묶음으로, 파드 안 컨테이너들은 IP 하나와 네트워크 네임스페이스를 공유해 `localhost`로 통신하고 볼륨을 함께 쓴다. 파드는 언제든 죽고 새로 생기는 일회용이라, 직접 만들기보다 워크로드 리소스가 관리하게 한다. 컨테이너가 아니라 파드를 단위로 삼는 이유는 반드시 같은 노드에서 함께 떠야 하는 컨테이너 묶음(앱과 로그 전달기, 앱과 프록시)을 하나로 스케줄하고 수명·네트워크·볼륨을 공유시키기 위해서다. 보통은 파드 하나에 앱 컨테이너 하나를 두고, 보조 컨테이너만 곁들인다.

**파드가 네트워크를 공유하는 방법**: 파드마다 아무 일도 하지 않는 **pause 컨테이너**가 먼저 떠서 네트워크 네임스페이스를 만들고 쥐고 있다. 앱 컨테이너들은 그 네임스페이스에 합류하므로 IP와 포트 공간을 공유한다. 그래서 같은 파드 안의 두 컨테이너는 `localhost`로 통신하지만, 같은 포트를 둘이 열 수는 없다. 앱 컨테이너가 재시작돼도 파드 IP는 pause 컨테이너가 유지한다. 파드 네임스페이스는 veth 쌍으로 노드의 브리지에 연결되고, 노드마다 겹치지 않는 파드 대역을 받아 노드 사이 라우팅(또는 오버레이)으로 다른 노드의 파드와 통신한다. 이 배선은 CNI 플러그인(Calico, Cilium 등)이 맡는다. 네임스페이스와 veth의 원리는 [[linux-network-namespace|리눅스 네트워크 네임스페이스와 ip 명령]]에 있다.

| 리소스 | 언제 |
| --- | --- |
| Deployment | 상태 없는 웹 서버·API. 롤링 업데이트와 롤백([[deployment-strategies\|배포 전략]]) |
| StatefulSet | DB·메시지 브로커처럼 파드마다 고정된 이름과 저장소가 필요할 때 |
| DaemonSet | 로그 수집기·노드 모니터링처럼 노드마다 하나씩 |
| Job / CronJob | 한 번 또는 주기적으로 실행하고 끝나는 배치 작업 |
| ConfigMap / Secret | 설정과 비밀 값을 이미지 밖에서 주입 |
| PersistentVolumeClaim | 파드가 죽어도 남는 저장소 요청 |

파드 생명주기, 프로브, 각 워크로드의 세부 설정은 [[kubernetes-workloads|쿠버네티스 워크로드와 파드 생명주기]], 볼륨과 설정 주입은 [[kubernetes-storage-config|쿠버네티스 저장소와 설정]]에 있다. 요청 경로에서 Service·HPA·Helm이 맡는 역할은 [[kubernetes-request-path|쿠버네티스 위 웹 서비스의 요청 경로]]에 있다.

## 서비스: 파드를 네트워크에 노출하는 네 가지 방법

파드 IP는 파드가 바뀔 때마다 달라진다. **서비스(Service)는 라벨로 고른 파드 집합 앞에 고정된 이름과 주소를 붙인다.** `spec.type`이 노출 범위를 정한다.

| 유형 | 노출 범위 | 동작 | 쓰임 |
| --- | --- | --- | --- |
| ClusterIP (기본값) | 클러스터 안 | 클러스터 내부 가상 IP를 받는다 | 서비스 간 내부 통신 |
| NodePort | 클러스터 밖 | ClusterIP에 더해 모든 노드에 같은 포트(기본 30000–32767)를 연다. `노드IP:노드포트`로 접근 | 개발·온프레미스, 외부 로드 밸런서를 직접 붙일 때 |
| LoadBalancer | 클러스터 밖 | NodePort에 더해 클라우드 로드 밸런서를 만들어 붙인다 | 클라우드에서 외부 공개 |
| ExternalName | 클러스터 밖의 대상 | 프록시 없이 DNS CNAME으로 외부 도메인을 가리킨다 | 외부 DB를 클러스터 안 이름으로 부를 때 |

```text
ClusterIP ⊂ NodePort ⊂ LoadBalancer   (앞의 것을 포함하며 범위를 넓힌다)
```

- `clusterIP: None`으로 만든 **헤드리스 서비스**는 가상 IP 없이 DNS로 파드 주소를 직접 돌려준다. StatefulSet이 파드별 고정 이름을 얻는 방법이다.
- HTTP 호스트·경로 단위의 라우팅은 서비스가 아니라 Ingress나 Gateway API가 맡는다. 서비스가 패킷을 파드로 보내는 원리(kube-proxy), DNS, Ingress, NetworkPolicy는 [[kubernetes-networking|쿠버네티스 네트워킹]]에 있다.

## 쿠버네티스 디자인 패턴

쿠버네티스 위에서 앱을 설계할 때 반복되는 해법을 네 묶음으로 나눈다. 『Kubernetes Patterns』(Bilgin Ibryam, Roland Huß)의 분류다.

| 묶음 | 패턴 | 핵심 |
| --- | --- | --- |
| 기초 | 헬스 프로브(Health Probe) | 컨테이너가 liveness·readiness·startup 프로브로 상태를 드러내야 플랫폼이 재시작·트래픽 차단을 판단한다 |
| | 예측 가능한 요구(Predictable Demands) | CPU·메모리 requests·limits와 의존성을 선언해야 스케줄러가 제대로 배치한다 |
| | 자동 배치(Automated Placement) | 스케줄러가 자원·어피니티·테인트/톨러레이션으로 노드를 고르는 원리 |
| 구조 | 초기화 컨테이너(Init Container) | 앱 컨테이너보다 먼저 끝까지 실행되는 준비 작업(마이그레이션, 설정 내려받기) |
| | 사이드카(Sidecar) | 앱을 고치지 않고 옆 컨테이너로 기능을 더한다(프록시, 로그 전달) |
| 행동 | 배치 잡(Batch Job) | 끝나는 작업을 Job으로 실행하고 재시도한다 |
| | 상태 있는 서비스(Stateful Service) | StatefulSet으로 고정 정체성과 저장소를 준다 |
| | 서비스 디스커버리(Service Discovery) | 클라이언트가 Service·DNS로 대상 파드를 찾는다 |
| 상위 | 컨트롤러(Controller) | 실제 상태를 지켜보다 선언된 상태로 맞추는 조정 루프 |
| | 오퍼레이터(Operator) | 커스텀 리소스(CRD)와 컨트롤러로 DB 백업·장애 조치 같은 운영 지식을 코드로 자동화한다 |

## 자주 쓰는 kubectl 명령

```bash
# 클러스터·컨텍스트
kubectl config get-contexts                 # 연결할 수 있는 클러스터 목록
kubectl config use-context <이름>           # 대상 클러스터 바꾸기
kubectl get nodes -o wide                   # 노드 상태

# 조회
kubectl get pods -n <네임스페이스>           # -A면 모든 네임스페이스
kubectl get deploy,svc,ingress
kubectl describe pod <파드>                 # 이벤트까지 보여 줘 장애 원인 찾기의 출발점
kubectl get pod <파드> -o yaml              # 실제 적용된 명세

# 배포
kubectl apply -f manifest.yaml              # 선언한 상태로 맞추기
kubectl rollout status deploy/<이름>
kubectl rollout undo deploy/<이름>          # 직전 리비전으로 되돌리기
kubectl scale deploy/<이름> --replicas=5

# 디버깅
kubectl logs <파드> -c <컨테이너> -f --previous   # 직전에 죽은 컨테이너 로그
kubectl exec -it <파드> -- sh
kubectl port-forward svc/<서비스> 8080:80   # 로컬에서 클러스터 서비스 접속
kubectl get events --sort-by=.metadata.creationTimestamp
kubectl top pod                             # metrics-server 필요

# 설정
kubectl create configmap app-config --from-file=config.yaml
kubectl create secret generic db --from-literal=password=...
```

## 배포판과 관리형 서비스

**쿠버네티스는 모든 것을 갖춘 PaaS가 아니다.** 컨테이너를 배치하고 살려 두는 핵심만 제공하고, 소스 코드를 이미지로 만드는 빌드, 앱 카탈로그, 로그·모니터링·알림, 기술 지원은 들어 있지 않다. 이 빈칸을 채워 묶은 것이 배포판(distribution)과 관리형 서비스다.

| | 쿠버네티스 직접 설치 (kubeadm 등) | OpenShift | 관리형 쿠버네티스 (GKE·EKS·AKS) |
| --- | --- | --- | --- |
| 성격 | 업스트림 그대로 | Red Hat의 기업용 배포판. 쿠버네티스 + 개발자 플랫폼 | 클라우드가 컨트롤 플레인을 운영 |
| 설치·운영 부담 | 설치는 가볍지만 업그레이드·etcd·인증서 등 운영을 모두 직접 | 설치가 무겁고 구독료가 들지만 운영 기능이 갖춰져 있다 | 가장 적다. 클러스터를 명령 하나(`gcloud container clusters create`)로 만든다 |
| 소스 → 이미지 | 직접 구성 | S2I(Source-to-Image)·빌드 설정 내장 | 클라우드 빌드 서비스(Cloud Build, CodeBuild) 연동 |
| 이미지 레지스트리 | 직접 구성 | 내장 레지스트리 | 클라우드 레지스트리(Artifact Registry, ECR, ACR) |
| 로그·모니터링 | 직접 구성 | Prometheus 기반 모니터링·로깅 스택 내장 | 클라우드 관측 서비스(Cloud Logging·Monitoring, CloudWatch) |
| 그 밖에 | - | 웹 콘솔, 프로젝트(네임스페이스+권한) 단위 팀 관리, Route, OperatorHub, 강한 기본 보안(비root 강제) | 노드 자동 업그레이드·복구, 클라우드 IAM 연동. GKE Autopilot·EKS Auto Mode는 노드까지 맡긴다 |
| 지원 | 커뮤니티 | Red Hat 구독 | 클라우드 지원 플랜 |
| 맞는 곳 | 학습, 특수한 온프레미스 | 온프레미스·하이브리드에서 플랫폼을 통째로 갖추려는 조직 | 클라우드를 쓰는 대부분 |

OpenShift의 커뮤니티 업스트림은 OKD다(과거 이름은 OpenShift Origin). GKE는 처음 Google Container Engine이라는 이름으로 나왔다가 Google Kubernetes Engine으로 바뀌었다. 직접 설치든 관리형이든 위 빈칸을 플랫폼 팀이 채워 개발자에게 내미는 것이 [[platform-engineering|플랫폼 엔지니어링]]이다.

### 컨테이너 전용 OS

노드에 올라가는 OS도 컨테이너에 맞춰 줄어들었다. 시작은 **CoreOS Container Linux**(2013)였다. 패키지 관리자 없이 앱을 모두 컨테이너로 돌리고, etcd·systemd·fleet으로 클러스터를 이뤘다.

| 특징 | 내용 |
| --- | --- |
| 읽기 전용에 가까운 최소 OS | 셸과 런타임 정도만 둔다. 노드에 직접 패키지를 깔지 않는다 |
| A/B 파티션 업데이트 | 쓰지 않는 루트 파티션에 새 OS를 쓰고 재부팅으로 전환한다. 문제가 생기면 이전 파티션으로 되돌린다 |
| 첫 부팅 때 한 번 구성 | 과거 cloud-config(YAML)에서 지금은 Ignition(Butane으로 작성)으로 사용자·SSH 키·유닛을 넣는다. 그 뒤로는 노드를 고치지 않고 교체한다 |
| 릴리스 채널 | Stable·Beta·Alpha 채널로 자동 업데이트 속도를 고른다 |

CoreOS사는 2018년 Red Hat에 인수됐고 Container Linux는 2020년 5월 지원이 끝났다. 뒤를 Fedora CoreOS, OpenShift 노드용 RHEL CoreOS, 포크인 Flatcar Container Linux가 잇고, AWS Bottlerocket, 쿠버네티스 전용 Talos Linux도 같은 계열이다. 같은 생각은 [[packer-machine-image|불변 인프라]]를 OS 단위로 적용한 것이다.

## 생태계 지도

쿠버네티스 자체는 핵심 기능만 갖고, 나머지는 플러그인과 주변 도구가 채운다. 구성 요소가 100개가 넘어 원소 주기율표처럼 정리한 지도가 있을 정도다. 도구 이름은 자주 바뀌므로 범주로 기억하고, 범주마다 무엇이 필요한지에서 출발해 고른다.

| 범주 | 채우는 문제 | 대표 도구 |
| --- | --- | --- |
| 클러스터 프로비저닝 | 클러스터와 클라우드 자원을 코드로 만든다 | Terraform·OpenTofu, Cluster API, 관리형 서비스(EKS·GKE·AKS) |
| 컨테이너 런타임 | 노드에서 컨테이너 실행 | containerd, CRI-O |
| 네트워킹 | 파드 간 통신(CNI), 진입점, 서비스 간 트래픽 | Cilium·Calico, Gateway API 구현체, Istio·Linkerd |
| 패키징·배포 | 리소스 묶음 관리와 GitOps | Helm, Kustomize, Argo CD, Flux |
| 클러스터 관리 | 여러 클러스터 운영, 터미널 UI | Rancher, k9s, Lens |
| 관측 | 지표·로그·트레이스 | Prometheus, Grafana, OpenTelemetry, Loki, Jaeger |
| 보안 | 이미지 스캔, 정책 강제, 런타임 탐지 | Trivy, OPA Gatekeeper·Kyverno, Falco |
| 저장소 | 상태 있는 워크로드의 볼륨 | CSI 드라이버, Rook·Ceph, Longhorn |

## 역사

| 시기 | 변화 |
| --- | --- |
| 2003~ | 구글이 사내에서 Borg(뒤에 Omega)로 모든 서비스를 컨테이너로 돌렸다. 파드, 서비스, 라벨, 파드마다 IP를 주는 모델이 여기서 왔다 |
| 2014.06 | 쿠버네티스(그리스어로 「조타수」, K와 s 사이 8글자를 줄여 k8s)를 오픈소스로 공개. Microsoft, IBM, Red Hat, CoreOS, Mesosphere 등이 곧 합류했다 |
| 2015.07 | 1.0 출시와 함께 CNCF에 기증되어 첫 프로젝트가 됐다 |
| 2016~2017 | PetSet → StatefulSet, ScheduledJob → CronJob으로 이름이 바뀌고, ReplicationController 대신 ReplicaSet·Deployment가 표준이 됐다. 노드는 한때 minion, 컨트롤 플레인은 master라 불렀다 |
| 2017~2018 | Swarm·Mesos/Marathon·Nomad와의 오케스트레이터 경쟁이 쿠버네티스로 정리됐다. CoreOS의 fleet(systemd 유닛을 클러스터에 배치하던 도구)도 개발을 멈췄고, 그 배치 규칙(`Conflicts`, `MachineOf`)은 파드 안티어피니티·어피니티로 이어진다([[kubernetes-scheduling-resources\|쿠버네티스 스케줄링과 자원 관리]]) |
| 2020 | rkt 런타임 저장소가 보관 처리됐다 |
| 2022 | 1.24에서 dockershim이 제거되어 containerd·CRI-O가 CRI로 직접 붙는다 |

etcd도 바뀌었다. 초기 v2 API는 디렉터리형 키와 TTL(`etcdctl set /foo bar --ttl 60`, `ls`)을 썼고, 지금의 v3는 평평한 키 공간에 접두사 조회(`etcdctl put`, `get --prefix`, `watch`)와 TTL 대신 리스(lease)를 쓴다. v2 API는 제거됐다. 초기 클러스터는 `discovery.etcd.io` 토큰으로 서로를 찾아 형성했다.

## 정리

- 쿠버네티스는 원하는 상태를 선언받아 조정 루프로 계속 맞추는 시스템이다.
- 컨트롤 플레인은 API 서버를 중심으로 etcd·스케줄러·컨트롤러가 돌고, 노드에서는 kubelet·kube-proxy·런타임이 일한다.
- 파드는 일회용이다. 워크로드 리소스가 관리하고, 서비스가 고정 주소를 준다.
- 서비스 유형은 ClusterIP → NodePort → LoadBalancer 순으로 노출 범위를 넓히고, ExternalName은 외부 이름을 가리킨다.
- 설계는 프로브·자원 선언 같은 기초 패턴부터 지킨다. 그래야 플랫폼이 자동으로 관리할 수 있다.

관련 노트: [[vm-vs-container|VM과 컨테이너]], [[kubernetes-workloads|쿠버네티스 워크로드]], [[kubernetes-networking|쿠버네티스 네트워킹]], [[kubernetes-scheduling-resources|쿠버네티스 스케줄링과 자원 관리]], [[kubernetes-security|쿠버네티스 보안]], [[kubernetes-operations|쿠버네티스 운영]], [[kubernetes-request-path|쿠버네티스 위 웹 서비스의 요청 경로와 구성 요소]], [[deployment-strategies|배포 전략]], [[observability|관측 가능성: 로그, 트레이스, 메트릭]], [[linux-network-namespace|리눅스 네트워크 네임스페이스와 ip 명령]]
