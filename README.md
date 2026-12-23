# BEJENNY Studio — 자체 홈페이지(쇼룸) + 제작문의 게시판

카페24 디자인 판매 브랜드 **BEJENNY Studio**의 고객용 쇼룸입니다.
프리미엄 9종 · 라이트 6종 · 글로벌 1종 스킨을 실제 라이브 데모로 비교하고,
**제작문의 게시판**에서 스킨 구매·기본 세팅·맞춤 제작 문의를 받을 수 있습니다.

> **2026-12-23 기준**: 판매중 **13종**(프리미엄 9종 + 라이트 Light 01~04) · 출시 예정 2종(Light 05~06) · 글로벌 준비 1종(PTMD0049065).

- 정적 사이트 (HTML · CSS · JS) — 빌드 도구 없음
- **서버비 0원**: localStorage 데모 모드로 바로 열리고, Google Sheets + Apps Script(무료)에 연결하면 실제 게시판으로 전환됩니다.
- 무료 배포: Cloudflare Pages / GitHub Pages (둘 다 무료 SSL)

---

## 1. 폴더 구성

```
bejenny-studio-site/
├── index.html                     쇼룸 · 비교표 · 수정 가이드 · 제작문의 게시판 · FAQ
├── styles.css                     전체 디자인 (PC 1440 / 모바일 390 반응형)
├── app.js                         쇼룸 필터 · 게시판 CRUD · 서버비 0원 API 어댑터(CONFIG.apiUrl)
├── assets/thumbs/*.jpg            스킨 카드 썸네일 16장 (800×500 · 실제 스킨 데모 메인 화면 캡처)
├── google-apps-script/Code.gs     게시판 백엔드 (Google Sheets · Apps Script, 무료)
├── .nojekyll                      GitHub Pages Jekyll 빌드 비활성화용 빈 파일
└── README.md                      이 문서
```

### 현재 스킨 반영 현황 (2026-12-23 기준)

| 구분 | 스킨 | 상품 코드 | 샘플몰 (라이브 데모) | 상태 | 가격 |
| --- | --- | --- | --- | --- | --- |
| 프리미엄 | BEJENNY Studio | PTMD879567 | https://ecudemo409801.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Pure | PTMD884470 | https://ecudemo409800.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Maison | PTMD884510 | https://ecudemo416484.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Volt | PTMD884500 | https://ecudemo416485.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Roast | PTMD884499 | https://ecudemo416486.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Ridge | PTMD884511 | https://ecudemo416487.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Lumière | PTMD884512 | https://ecudemo416488.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Paws | PTMD884503 | https://ecudemo416489.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 프리미엄 | BEJENNY Select | PTMD884339 | https://ecudemo416490.cafe24.com/ | 판매중 | 220,000원 (기본 세팅 260,000원) |
| 라이트 | BEJENNY Light 01 | PTMD884704 | https://ecudemo409879.cafe24.com/ | 판매중 | 200,000원 |
| 라이트 | BEJENNY Light 02 | PTMD884854 | https://ecudemo416973.cafe24.com/ | 판매중 | 200,000원 |
| 라이트 | BEJENNY Light 03 | PTMD884884 | https://ecudemo416977.cafe24.com/ | 판매중 | 200,000원 |
| 라이트 | BEJENNY Light 04 | PTMD884916 | https://ecudemo417068.cafe24.com/ | 판매중 | 200,000원 |
| 라이트 | BEJENNY Light 05 (펫) | PTMD884954 | https://ecudemo417121.cafe24.com/ | 출시 예정 (임시저장 · 심사 신청 전) | 200,000원 |
| 라이트 | BEJENNY Light 06 (주얼리 · AppKit v2.5) | PTMD884968 | https://ecudemo417126.cafe24.com/ | 출시 예정 (임시저장 · 심사 신청 전) | 200,000원 |
| 글로벌 | BEJENNY Studio EN | PTMD0049065 | https://ecgdemous2386.cafe24shop.com/ | 준비중 (무료 임시저장) | — |

---

## 2. 서버비 0원 운영 가이드 (총 3단계)

> 필요한 것: Google 계정 1개, Cloudflare(또는 GitHub) 계정 1개.
> **신용카드 등록 없이** 무료로 운영됩니다.

### Step 1. Google Sheets + `Code.gs` 웹앱 배포 (약 5분 · 무료)

1. [Google Sheets](https://sheets.new)에서 새 스프레드시트를 만들고 이름을 `BEJENNY 제작문의`로 저장합니다.
2. 상단 메뉴 **확장 프로그램 → Apps Script**를 클릭합니다.
3. 기본 코드(`function myFunction() {}`)를 지우고, [`google-apps-script/Code.gs`](google-apps-script/Code.gs) **전체 내용을 붙여 넣습니다.**
4. 코드 맨 위의 두 줄을 내 설정에 맞게 바꿉니다.

   ```js
   var OPERATOR_EMAIL = 'your-email@gmail.com'; // 새 문의 알림 받을 Gmail 주소 (현재 Code.gs의 플레이스홀더)
   var NOTIFY_ON_CREATE = true;                  // 새 문의 등록 시 메일 알림
   ```

5. **저장(Ctrl/Cmd + S)** → **배포 → 새 배포** →
   - 유형 선택: **웹앱**
   - 설명: `BEJENNY 제작문의 게시판`
   - 실행 계정: **나**
   - 액세스 권한: **모든 사용자 (Anyone)** ← 익명 방문자의 목록 조회를 위해 반드시 필요합니다.
   - **배포** 클릭 → Google 권한 요청에서 **액세스 승인** → 계정 선택 → "고급" → "안전하지 않음(계속)" → "허용".
6. 배포 완료 화면의 **웹 앱 URL**을 복사합니다. (`https://script.google.com/macros/s/AKfycb.../exec`)
7. 확인: 브라우저에서 `웹앱URL?action=list`을 열면 `{"ok":true,"data":{"items":[],"count":0}}` 같은 JSON이 보입니다. (시트에 `inquiries` 탭과 헤더가 자동 생성됩니다.)
8. 게시판 스프레드시트에 **헤더 자동 생성** · 새 문의 **알림 메일** · **답변 등록** · **삭제 토큰**이 모두 준비됐습니다.

#### 답변 다는 방법 (운영)

- 새 문의가 들어오면 `OPERATOR_EMAIL`로 **알림 메일**이 옵니다.
- 시트 `inquiries` 탭에서 해당 번호(`no`)의 행을 찾아
  - `status` 칸을 **`답변완료`**로 변경
  - `answer` 칸에 답변 작성
- 홈페이지 새로고침만 하면 게시판 목록 상태가 `답변완료`로 바뀌고, 상세 모달에 답변이 표시됩니다. (비밀글은 비밀번호 확인 후에만 보입니다.)
- 숨기고 싶은 글은 행을 삭제하거나 `status`를 `숨김`으로 바꾸면 접수대기로 표시됩니다. (삭제가 깔끔합니다.)

#### 시트 컬럼 구성 (`inquiries`)

| 컬럼 | 이름 | 설명 |
| --- | --- | --- |
| A | `id` | 문의 고유 ID (자동) |
| B | `no` | 게시글 번호 (1, 2, 3 … 자동) |
| C | `type` | 유형 · `스킨 구매·세팅` / `맞춤 제작` / `기능 문의` / `기타` |
| D | `title` | 제목 |
| E | `author` | 작성자 (목록에서는 자동 마스킹: `박*훈`) |
| F | `contact` | 연락처/이메일 — **절대 공개되지 않음** |
| G | `skin` | 관심 스킨 |
| H | `budget` | 예상 예산 |
| I | `content` | 문의 내용 |
| J | `secret` | 비밀글 여부 (`TRUE`/`FALSE`) |
| K | `passwordHash` | 비밀번호 SHA-256 해시 — 원문 저장 안 함 |
| L | `status` | `접수대기` / `답변완료` ← 운영자가 변경 |
| M | `answer` | 관리자 답변 ← 운영자가 작성 |
| N | `createdAt` | 작성 시각 (ISO) |
| O | `updatedAt` | 수정 시각 (ISO) |
| P | `deleteToken` | 본인 글 삭제용 토큰 — **절대 공개되지 않음** |

#### 보안 동작 요약

- `doGet?action=list`: 공개 글만 본문·답변을 반환합니다. **비밀글은 제목 · 마스킹 작성자 · 상태 · 작성일만** 반환하며 연락처·내용·답변·비밀번호 해시·삭제 토큰은 응답에 포함되지 않습니다.
- `doPost action=verify`: 비밀번호 SHA-256(`"bejenny:" + 비밀번호`) 해시가 일치할 때만 본문/답변을 반환합니다.
- `doPost action=create`: 저장 + 운영자 Gmail 알림. 응답으로 `deleteToken`을 한 번만 발급합니다.
- `doPost action=delete`: 그 `deleteToken`이 일치할 때만 삭제합니다. (브라우저 localStorage에만 보관)
- Apps Script 웹앱 응답에는 접속 도메인 제한 기능이 없습니다. 특정 도메인에서만 쓰고 싶다면 시트에 숨김 열을 추가해 Origin을 검사하는 코드를 덧붙이면 됩니다. (연락처가 담긴 DB이므로 시트 공유 범위는 "나만 보기"로 유지하세요.)

### Step 2. `app.js`의 `CONFIG.apiUrl`에 웹앱 URL 붙여넣기

[`app.js`](app.js) 맨 위:

```js
const CONFIG = {
  apiUrl: "",   // ← 여기에 Step 1에서 복사한 ".../exec" 주소를 붙여넣으세요.
  ...
};
```

```js
const CONFIG = {
  apiUrl: "https://script.google.com/macros/s/AKfycb.../exec",
  ...
};
```

- **비워 두면**: `localStorage` 데모 모드 — 예시 글 5건이 보이고, 글쓰기·비밀글·삭제가 브라우저에 저장됩니다. (미리보기·시연용)
- **URL을 넣으면**: 같은 UI가 그대로 실제 게시판으로 자동 전환됩니다. (`목록 조회 · 글쓰기 · 비밀글 확인 · 답변 표시 · 본인 글 삭제`)
- 게시판 하단 배지도 자동으로 `Google Sheets 연동 · 서버비 0원`으로 바뀝니다.

> Code.gs를 수정한 뒤에는 **배포 → 배포 관리 → 수정(연필) → 버전: 새 버전 → 배포**를 해야 반영됩니다. (웹앱 URL은 그대로 유지됩니다.)

### Step 3. Cloudflare Pages 또는 GitHub Pages에 무료 업로드

#### 방법 A — Cloudflare Pages (가장 간단 · 무료 SSL · 커스텀 도메인 무료)

1. [Cloudflare 대시보드](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Upload assets**.
2. 프로젝트 이름 `bejenny-studio` 입력 → `bejenny-studio-site` **폴더 전체를 드래그앤드롭**(`index.html`, `styles.css`, `app.js`, `assets/`) → **Deploy site**.
3. `https://bejenny-studio.pages.dev` 주소가 즉시 생성됩니다. (SSL 자동, 대역폭·요청 무제한 무료)
4. 도메인을 샀다면 **Custom domains → Set up a domain**에서 `www.bejenny-studio.co.kr` 등을 연결하면 DNS·SSL까지 자동 설정됩니다.

CLI로 올리려면 (Node.js 설치 후):

```bash
npx wrangler pages deploy bejenny-studio-site --project-name=bejenny-studio
```

#### 방법 B — GitHub Pages

1. GitHub에 새 저장소(예: `bejenny-studio-site`)를 만들고 `bejenny-studio-site` 폴더 내용을 푸시합니다. (저장소 루트의 빈 `.nojekyll` 파일로 Jekyll 빌드를 건너뜁니다 — 포함 상태)
2. 저장소 **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**.
3. `https://<계정>.github.io/bejenny-studio-site/`에서 열립니다. (모든 파일이 상대경로(`styles.css`, `app.js`, `assets/thumbs/*.jpg`)라 하위 경로에서도 그대로 동작합니다.)
4. **Custom domain**에 도메인을 입력하고 DNS에 CNAME(`<계정>.github.io`)을 추가하면 무료 SSL로 연결됩니다. (저장소 루트에 `CNAME` 파일 생성)

> 업로드 전 확인: `google-apps-script/` 폴더와 `README.md`는 홈페이지에서 쓰지 않으므로 올려도 되지만(정적 파일일 뿐), 원하면 빼고 올려도 됩니다. 단, **`assets/` 폴더는 반드시 함께** 올려야 썸네일이 깨지지 않습니다.

---

## 3. 무료 한도 체크 (2026년 기준 일반적인 한도)

| 서비스 | 무료 범위 | 이 사이트 기준 |
| --- | --- | --- |
| Google Sheets | 15GB (Google 계정 공용), 셀 1,000만 개 | 문의 1,000건도 1.6만 셀 |
| Google Apps Script | 실행 6분/회, 동시 실행 제한 | 문의 1건 처리 ≈ 1~2초 |
| Gmail 알림 (`MailApp`) | 소비자 계정 하루 100통 | 하루 신규 문의 100건까지 알림 |
| Cloudflare Pages | 빌드 500회/월, 정적 요청·대역폭 무제한 | 완전 무료 |
| GitHub Pages | 저장소·사이트 1GB, 월 100GB 트래픽 | 약 1MB 사이트 — 문제 없음 |

> 문의가 하루 100건 이상으로 늘면 알림 메일만 한도에 걸릴 수 있습니다(게시판 저장은 계속됨). 그때는 `NOTIFY_ON_CREATE = false`로 두거나 아래 대안으로 옮기면 됩니다.

---

## 4. 대안 1줄 요약

| 방법 | 비용 | 난이도 | 이럴 때 |
| --- | --- | --- | --- |
| **Google Sheets + Apps Script** (이 문서 기본) | 0원 | 복사·붙여넣기 | 바로 운영하고 시트에서 답변 |
| Cloudflare Pages Functions + D1 무료 티어 | 0원 (5GB · 하루 10만 요청) | 코드 작성 필요 | 진짜 데이터베이스·검색이 필요할 때 |
| 카페24 자체 게시판 링크 연동 | 0원 | 설정만 | 개발 없이 카페24 게시판을 그대로 쓸 때 |

- **Cloudflare Pages Functions + D1 무료 티어**: Cloudflare Pages에 `/functions/api/inquiries.js`를 추가하고 D1(무료 5GB · 하루 10만 요청)을 붙이면 Google 계정 없이도 서버리스 게시판이 됩니다. (진짜 데이터베이스가 필요할 때)
- **카페24 자체 게시판 링크 연동**: 카페24 쇼핑몰에 내장된 게시판(`/board/question/list.html` 등)을 만들어 홈페이지 메뉴 `제작문의`를 그 링크로 연결만 해도 됩니다. (개발 완전 0 — 카페24 계정에 게시판 생성 후 링크 교체)

---

## 5. 오픈 전 교체할 플레이스홀더 체크리스트

- [ ] `index.html` **푸터 사업자 정보**: 대표자 `00000` → 실제 대표명, 전화 `02-0000-0000`, 이메일 `hello@bejenny-studio.example` → 실제 연락처
- [ ] 사업자등록번호 `123-45-67890`, 통신판매업신고 `제2026-서울강남-0000호`, 주소 `서울특별시 강남구 테헤란로 123` → 실제 정보
- [ ] 푸터 하단 문구 "※ 전화 · 사업자등록번호 · 이메일은 오픈 전 실제 정보로 교체해 주세요." 삭제
- [ ] 상호 `제이팩토리` 표기는 실제 사업자 상호와 일치하는지 확인
- [ ] `app.js`의 `CONFIG.apiUrl`에 Apps Script 웹앱 URL 입력 (Step 2)
- [ ] `google-apps-script/Code.gs`의 `OPERATOR_EMAIL`을 실제 관리자 메일로 교체 (Step 1)
- [ ] (선택) 카페24 디자인센터 **실제 상품 링크**를 카드 버튼에 추가 — 현재 카드 버튼은 라이브 데모(`*.cafe24.com`)로 연결됨
- [ ] (선택) 라이트 05·06 카드: 출시(판매중 전환) 후 상태 배지(`출시 예정` → `판매중`)·`data-status`(`soon` → `sale`) 교체 (상품 코드 `PTMD884954`·`PTMD884968`와 라이브 데모 링크는 반영 완료)
- [ ] (선택) 글로벌 EN 카드: 유료 전환·심사 후 상태 배지(`준비중` → `판매중`)와 가격 문구 교체
- [ ] (선택) `index.html` `<head>`의 `og:title`/`og:description`과 공유 이미지(`og:image`) 추가
- [ ] (선택) 도메인 연결 후 `robots.txt`/`sitemap.xml`, 방문자 분석(Cloudflare Web Analytics — 무료 · 쿠키 없음) 추가
- [ ] 배포 후 실제 추가 문의 1건 → 알림 메일 → 시트에서 `답변완료`·`answer` 입력 → 홈페이지 반영까지 **한 번 직접 테스트**
- [ ] 비밀글 1건 등록 → 다른 사람(또는 시크릿 창)에서 목록에 본문이 안 보이는지 확인

---

## 6. 로컬 미리보기 & 검증

```bash
# bejenny-studio-site 폴더에서 정적 서버 실행
cd bejenny-studio-site && python3 -m http.server 8787
# 브라우저에서 http://localhost:8787/ 열기 (localStorage 데모 모드)
```

- 데모 예시 글 5건(공개 3 + 비밀글 2), **예시 비밀글 비밀번호: `1234`**
- 데모 모드의 작성 글은 브라우저 `localStorage` 키 `bejenny_board_v1`에 저장됩니다. 초기화하려면 콘솔에서 `localStorage.removeItem("bejenny_board_v1")` 후 새로고침.
- Playwright 검증 항목: PC 1440×900 · 모바일 390×844 가로 넘침 0px, 콘솔 에러 0건, 쇼룸 필터 칩 전환, 문의 등록 → 목록 반영 → 상세 열기 → 삭제, 비밀글 비밀번호 확인, 새로고침 후 유지.

---

## 7. 문의 게시판 UI 메모

- 데모 모드 안내 배지는 게시판 하단에 작게 `프런트엔드 초안 · localStorage 데모`로만 표시됩니다. `CONFIG.apiUrl`을 채우면 `Google Sheets 연동 · 서버비 0원`으로 자동 변경됩니다.
- 모바일(≤760px)에서는 게시판 목록이 표(번호·유형·제목·작성자·작성일·상태)에서 카드 리스트로 전환됩니다.
- `스킨 구매·세팅` / `맞춤 제작` 문의 버튼(히어로 · 비교표 · 헤더 CTA)을 누르면 유형·관심 스킨·예산이 미리 선택된 글쓰기 모달이 열립니다.
