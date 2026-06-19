document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");
    
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            
            const userVal = document.getElementById("username").value;
            const passVal = document.getElementById("password").value;
            
            try {
                // Hacer petición al servidor para validar login
                const response = await fetch("/api/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ username: userVal, password: passVal })
                });
                
                const data = await response.json();
                
                if (response.ok) {
                    // Login exitoso, guardar en sessionStorage
                    sessionStorage.setItem("loggedUser", JSON.stringify(data.user));
                    window.location.href = "dashboard.html";
                } else {
                    alert(data.error || "Usuario o contraseña incorrectos.");
                }
                
            } catch (error) {
                console.error("Error haciendo login:", error);
                alert("Hubo un problema comunicándose con el servidor.");
            }
        });
    }
});
