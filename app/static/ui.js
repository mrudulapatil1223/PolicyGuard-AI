const find = (id) => document.getElementById(id);
let sessionEpoch = 0;
let signingIn = false;

async function api(path, method = "GET", body) {
  const response = await fetch("/api/" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Please check your input.",
    );
  return data;
}

function showError(error) {
  find("error").textContent = error?.message || "";
  find("error").hidden = !error;
}

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function render(message) {
  const entry = document.createElement("article");
  entry.append(node("h2", message.question), node("p", message.answer));
  for (const source of message.sources)
    entry.append(node("div", source.title + " · v" + source.version));
  entry.append(node("small", "Response time: " + message.latency_ms + " ms"));
  find("messages").append(entry);
}

function view(section) {
  for (const id of ["signin", "workspace", "library"])
    find(id).hidden = id !== section;
  find("nav").hidden = section === "signin";
  showError();
}

async function openChat(role) {
  const [health, history] = await Promise.all([api("health"), api("history")]);
  sessionEpoch += 1;
  find("role").textContent = "Signed in as " + role;
  find("mode").textContent =
    health.mode === "demo"
      ? "Offline demo · deterministic policy responses"
      : "Live AI";
  find("messages").replaceChildren();
  history.forEach(render);
  view("workspace");
}

find("login").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (signingIn) return;
  signingIn = true;
  showError();
  try {
    const { role } = await api("login", "POST", {
      username: find("username").value,
      password: find("password").value,
    });
    find("password").value = "";
    await openChat(role);
  } catch (error) {
    showError(error);
  } finally {
    signingIn = false;
  }
});

for (const button of find("demo-accounts").querySelectorAll("button")) {
  button.onclick = () => {
    find("username").value = button.dataset.account;
    find("password").value = "northbridge-demo";
    find("login").requestSubmit();
  };
}

for (const button of find("suggestions").querySelectorAll("button")) {
  button.onclick = () => {
    find("question").value = button.textContent;
    find("question").focus();
  };
}

find("ask").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = event.target.querySelector("button");
  const question = find("question").value.trim();
  if (!question || submit.disabled) return;
  const epoch = sessionEpoch;
  showError();
  find("loading").hidden = false;
  submit.disabled = true;
  find("clear").disabled = true;
  try {
    const message = await api("chat", "POST", { question });
    if (epoch === sessionEpoch) {
      render(message);
      find("question").value = "";
    }
  } catch (error) {
    if (epoch === sessionEpoch) showError(error);
  } finally {
    if (epoch === sessionEpoch) {
      find("loading").hidden = true;
      find("clear").disabled = false;
      submit.disabled = false;
    }
  }
});

find("clear").onclick = async () => {
  const epoch = sessionEpoch;
  try {
    await api("history", "DELETE");
    if (epoch !== sessionEpoch) return;
    find("messages").replaceChildren();
    showError();
  } catch (error) {
    if (epoch === sessionEpoch) showError(error);
  }
};
find("chat-tab").onclick = () => view("workspace");
find("library-tab").onclick = async () => {
  const epoch = sessionEpoch;
  try {
    const policies = await api("policies");
    if (epoch !== sessionEpoch) return;
    find("policies").replaceChildren(
      ...policies.map((p) =>
        node(
          "li",
          [
            p.title,
            "v" + p.version,
            p.effective,
            p.access,
            p.department,
            p.status,
          ].join(" · "),
        ),
      ),
    );
    view("library");
  } catch (error) {
    if (epoch === sessionEpoch) showError(error);
  }
};
find("logout").onclick = async () => {
  find("logout").disabled = true;
  try {
    await api("logout", "POST");
    sessionEpoch += 1;
    find("messages").replaceChildren();
    find("policies").replaceChildren();
    find("question").value = "";
    find("loading").hidden = true;
    find("clear").disabled = false;
    find("ask").querySelector("button").disabled = false;
    view("signin");
  } catch (error) {
    showError(error);
  } finally {
    find("logout").disabled = false;
  }
};
api("session")
  .then(({ role }) => openChat(role))
  .catch(() => view("signin"));
