export async function chooseInstallation() {
    return "declined";
}
export async function install(_destination, decision) {
    return decision === "unavailable" ? "unavailable" : "declined";
}
