Merry Christmas - AISH - (Knitted Page)

[설치]
이 폴더 전체를 웹 서버의 원하는 위치에 그대로 올리면 됩니다.
  예) /var/www/html/christmas/  ->  https://내도메인/christmas/
index.html 과 fonts 폴더가 같은 위치에 있어야 합니다.
외부 CDN을 쓰지 않으므로 서버에서 따로 설정할 것은 없습니다.

[보는 환경]
HTML-in-Canvas 기능을 쓰기 때문에 아래에서만 니트로 보입니다.
  - Chrome 또는 Edge 157 이상 (컴퓨터)
  - Claude 데스크톱 앱
그 밖의 브라우저(사파리, 파이어폭스, 휴대폰)에서는 안내 화면이 나옵니다.

[문구 바꾸기]
index.html 에서 다음 두 줄을 찾아 글자를 바꾸면 됩니다.
  data-live>Merry Christmas</h1>
  data-live>- AISH -</p>

[구성]
index.html            페이지 뼈대 (제목, 버튼 등 화면에 짜이는 내용)
css/style.css         카드 크기, 색, 글꼴, 버튼 모양
js/unsupported.js     지원하지 않는 브라우저에서 안내 화면을 띄우는 부분
js/shaders.js         니트 그림을 그리는 GPU 셰이더 (실, 코, 나무 테이블, 바늘)
js/knit.js            페이지를 읽어 코로 바꾸고, 실 당기기와 다시 짜기를 움직이는 본체
fonts/                Outfit 글꼴 (SIL Open Font License)

이 폴더 안의 파일이 프로그램 전체입니다. 따로 빌드하거나 설치할 것은 없습니다.

[색 바꾸기]
css/style.css 의 #card.y0 ~ y3 줄에서 바탕(--bg), 글자(--ink), 강조(--accent),
AISH 줄 색(--sign)을 바꿀 수 있습니다.
