/* 마이로그 함께 쓰기용 클라우드(Supabase) 주소와 공개 키.
   비어 있으면 마이로그는 이 폰 안에만 저장돼요.
   key 에는 Supabase의 공개용 키(publishable / anon)만 넣어요. 비밀 키(secret / service_role)는 절대 넣지 않아요.
   공개 키는 앱 안에 들어가도 되는 키이고, 누가 무엇을 볼지는 tools/mylog_setup.sql 의 규칙이 정해요. */
window.LOG_CLOUD = { url: 'https://agisjabtvdythyszbhnr.supabase.co', key: 'sb_publishable_nKk8iP4zrFOUnZI85jCJAA_wU0oCY4J' };
