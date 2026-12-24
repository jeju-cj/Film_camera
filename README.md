# 그해, 제주

카메라를 고르면 그 카메라의 필름 색감과 렌즈 느낌(입자, 빛번짐, 비네팅, 빛샘, 날짜 각인, 테두리)으로 찍히는 사진 웹앱이에요.

- 웹앱 주소: https://jeju-cj.github.io/Film_camera/ (안드로이드 크롬에서 열고 "홈 화면에 추가")
- APK: Releases의 `film-camera.apk` (웹 주소를 여는 앱이라 기능은 자동으로 업데이트돼요)
- APK에서는 찍은 사진이 사진첩의 `Pictures/from 제주` 폴더에 바로 저장돼요.
- 스튜디오(찍은 사진 목록)는 각자 폰 안에만 저장돼요. 사진마다 원본도 함께 남겨서, 스튜디오에서 다른 필터로 다시 입혀도 필터가 겹치지 않아요. 스튜디오에서 지워도 이미 폰 사진첩에 저장된 사진은 남아요.
- 카메라 14종(2.6): 애월 노을, 금능해변, 비 오는 탑동, 우도 햇살, 귤밭필름, 함덕 여름, 수학여행 27컷, 올레 산책, 신혼여행 1987, 시청앞 혼술, 원도심 골목, 디카 2003, 밤거리, 협재사진관. 4컷 사진관 모드, 타이머, 필터 세기도 있어요.
- 색감은 `luts.png`(카메라별 33×33×33 색표 14줄)로 입혀요. 플래시·빛번짐·입자·비네팅 같은 효과는 `cams.js`의 `look` 값으로 조절해요.
- 나머지 13종은 `cams.js`에 설정이 남아 있고, `ACTIVE` 목록에서만 빠져 있어요. 같은 방식으로 다시 만들면 목록에 넣어요.
- 디카 2003을 뺀 색표는 spektrafilm 필름 프로필(Andrea Volpato, https://github.com/andreavolpato/spektrafilm)로 계산했고 CC BY-SA 4.0을 따라요. 시청앞 혼술는 spectral_film_lut(Jan Lohse, MIT) 자료로 계산했어요. 자세한 출처와 변경 내역은 `LUT_CREDITS.txt`에 있어요.
- 앱 아이콘과 시작 화면 카메라 사진은 Hiyotada의 위키미디어 공용 사진(CC BY-SA 3.0)에서 글자를 지우고 배경을 바꿔 만들었어요. 바꾼 그림도 CC BY-SA 3.0이에요. 원본 주소와 바꾼 점은 `IMAGE_CREDITS.txt`에 있어요.
- 예시 사진: `photos/카메라id.jpg` (대부분 AI로 만든 이미지, 금능해변·올레 산책은 직접 찍은 사진, 보정 없는 원본). 목록은 `photos.js`.

만든 곳: 제주지점
- 겨울 시즌 예시 사진 4장: 위키미디어 공용 Lcarrion88·Jaccoob23·W.carter·Famartin 사진(CC BY-SA 4.0)을 잘라 줄임. 자세한 출처는 IMAGE_CREDITS.txt
- 백록담 별빛 예시 사진: 미국 토지관리국(BLM) "Steens Mountain at Night", 공공 저작물. 색은 spektrafilm Provia 100F 자료로 계산(CC BY-SA 4.0)
- 셔터 소리: 앱(APK)에서는 안드로이드 기본 카메라 셔터음(MediaActionSound)을 그대로 씀. 웹·예전 앱에서는 sounds/shutter.wav(tools/shutter_synth.py로 직접 합성).
- 문구 글꼴(나눔손글씨 펜·붓, 개구, 주아, 연성, 고운바탕, 고운돋움): Google Fonts에서 불러오는 SIL Open Font License 글꼴.
