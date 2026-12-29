document.addEventListener("DOMContentLoaded", () => {
  const client = window.cociSupabase;
  const authPanel = document.getElementById("auth");
  const accountPanel = document.getElementById("account");
  const message = document.getElementById("message");
  if (!client || !authPanel || !accountPanel || !message) return;

  const say = text => { message.textContent = text; };
  const showAccount = user => {
    authPanel.style.display = "none";
    accountPanel.style.display = "block";
    const label = document.getElementById("welcome");
    if (label) label.textContent = "Welcome, " + (user.user_metadata?.artist_name || user.email || "Artist");
  };
  const showLogin = () => {
    authPanel.style.display = "block";
    accountPanel.style.display = "none";
  };

  document.getElementById("registerBtn")?.addEventListener("click", async () => {
    const artistName = document.getElementById("artistName").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    if (!artistName || !email || password.length < 8) {
      say("Enter your artist name, a valid email and a password of at least 8 characters.");
      return;
    }
    say("Creating your account...");
    const { data, error } = await client.auth.signUp({
      email, password, options: { data: { artist_name: artistName } }
    });
    if (error) return say(error.message);
    if (data.session) {
      showAccount(data.user);
      say("Account created. Your artist dashboard is ready.");
    } else {
      say("Check your email to confirm your account, then sign in.");
    }
  });

  document.getElementById("loginBtn")?.addEventListener("click", async () => {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    if (!email || !password) return say("Enter your email and password.");
    say("Signing in...");
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return say(error.message);
    showAccount(data.user);
    say("Signed in successfully.");
  });

  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) return say(error.message);
    showLogin();
    say("You have signed out.");
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) return say(error.message);
    if (data.session) showAccount(data.session.user);
  });
});
