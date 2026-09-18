import { useState } from "react";

function Api() {
    const [id, setId] = useState("");
    const [user, setUser] = useState(null);
    const [error, setError] = useState("");

    const testApi = async () => {
        try {
            setError("");
            setUser(null);

            const response = await fetch(`http://localhost:3000/users/${id}`);

            if (!response.ok) {
                throw new Error("User not found");
            }

            const data = await response.json();
            setUser(data);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div>
            <h1>API Tester</h1>

            <input
                type="number"
                placeholder="Enter User ID"
                value={id}
                onChange={(e) => setId(e.target.value)}
            />

            <button onClick={testApi}>Test API</button>

            {user && (
                <div>
                    <h3>API Response</h3>
                    <p>ID: {user.id}</p>
                    <p>Name: {user.name}</p>
                    <p>Age: {user.age}</p>
                </div>
            )}

            {error && <p>{error}</p>}
        </div>
    );
}

export default Api;