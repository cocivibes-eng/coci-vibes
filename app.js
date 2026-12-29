
/* COCI VIBES — Shared Website Functions */

window.COCI = {
  name: "COCI VIBES",
  version: "2.0",

  pages: {
    home: "index.html",
    releases: "release.html",
    dashboard: "dashboard.html",
    royalties: "royalties.html",
    pricing: "pricing.html",
    admin: "admin.html"
  },

  goTo(page) {
    const destination = this.pages[page];

    if (destination) {
      window.location.href = destination;
    } else {
      console.error("COCI VIBES: Page not found:", page);
    }
  },

  logout() {
    if (window.cociSupabase) {
      return window.cociSupabase.auth.signOut()
        .then(() => {
          window.location.href = "index.html";
        });
    }

    window.location.href = "index.html";
  },

  async getUser() {
    if (!window.cociSupabase) {
      return null;
    }

    const { data, error } =
      await window.cociSupabase.auth.getUser();

    if (error) {
      console.error(error);
      return null;
    }

    return data.user;
  }
};

console.log("COCI VIBES v2.0 loaded");
