# Edge Functions 배포 가이드

## 문제
`create-team-member-auth` Edge Function이 배포되지 않아 401 에러 발생

## 배포 방법

### Supabase Dashboard 접속
1. https://supabase.com/dashboard 접속
2. 프로젝트 선택: `qmpuerpldaxwiekktojq`
3. 좌측 메뉴 → **Edge Functions** 클릭

---

## 함수 1: create-team-member-auth

**역할**: 팀원 추가 시 로그인 계정 생성

### 생성 단계
1. **New Function** 클릭
2. 함수명: `create-team-member-auth`
3. 아래 코드 전체 복사 후 붙여넣기
4. **Deploy** 클릭

### 코드

```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const { memberId, email, password } = await req.json()

    if (!memberId || !email || !password) {
      return new Response(
        JSON.stringify({ error: "필수 파라미터가 누락되었습니다." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (password.length < 6) {
      return new Response(
        JSON.stringify({ error: "비밀번호는 최소 6자 이상이어야 합니다." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    )

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    })

    if (authError) {
      return new Response(
        JSON.stringify({ error: authError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const { error: updateError } = await supabaseAdmin
      .from("team_members")
      .update({ email, auth_user_id: authData.user.id })
      .eq("id", memberId)

    if (updateError) {
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
      return new Response(
        JSON.stringify({ error: updateError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    return new Response(
      JSON.stringify({ success: true, userId: authData.user.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## 함수 2: reset-team-member-password (선택)

**역할**: 팀원 비밀번호 초기화

### 생성 단계
1. **New Function** 클릭
2. 함수명: `reset-team-member-password`
3. 아래 코드 전체 복사 후 붙여넣기
4. **Deploy** 클릭

### 코드

```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const { memberId, password } = await req.json()

    if (!memberId || !password) {
      return new Response(
        JSON.stringify({ error: "필수 파라미터가 누락되었습니다." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    )

    const { data: member, error: memberError } = await supabaseAdmin
      .from("team_members")
      .select("auth_user_id")
      .eq("id", memberId)
      .single()

    if (memberError || !member) {
      return new Response(
        JSON.stringify({ error: "팀원을 찾을 수 없습니다." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (!member.auth_user_id) {
      return new Response(
        JSON.stringify({ error: "계정이 생성되지 않은 팀원입니다." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      member.auth_user_id,
      { password }
    )

    if (updateError) {
      return new Response(
        JSON.stringify({ error: updateError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
```

---

## 배포 확인

1. Edge Functions 목록에서 함수 상태 확인 (Active)
2. `npm run dev` 실행
3. 팀원 관리 → 팀원 추가 → "계정도 함께 생성" 체크
4. 이메일/비밀번호 입력 후 추가
5. 401 에러 없이 성공하면 완료

---

## 트러블슈팅

### 복사 시 오류 발생하는 경우
- 코드블록 내부만 정확히 복사 (``` 제외)
- 메모장에 먼저 붙여넣기 후 다시 복사
- 브라우저 캐시 삭제 후 재시도

### 이미 함수가 있는 경우
- 기존 함수 삭제 후 재생성
- 또는 기존 함수 선택 → 코드 수정 → Redeploy
