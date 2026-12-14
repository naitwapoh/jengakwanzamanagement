export async function signIn(auth,username,password,request=fetch) {
  const login=username.trim().toLowerCase();
  if(!login || login.includes('@')) throw new Error('Enter your username, not an email address.');
  let result;
  if(login==='admin'){
    const response=await request('/api/login/admin',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({password}),
      cache:'no-store',
      redirect:'error'
    });
    const body=await response.json().catch(()=>({}));
    if(!response.ok || !body.access_token || !body.refresh_token){
      throw new Error(body.error || 'Sign-in is unavailable. Please try again.');
    }
    result=await auth.setSession(body);
  } else {
    result=await auth.signInWithPassword({email:login+'@staff.jenga.invalid',password});
  }
  if(result.error) throw result.error;
}
