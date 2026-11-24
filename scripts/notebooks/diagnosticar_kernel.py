"""Diagnóstico de inicio de kernel sin cargar datos ni notebooks."""
from jupyter_client import KernelManager

print("Creando KernelManager", flush=True)
km = KernelManager(kernel_name="heladas-imata")
print("Lanzando kernel", flush=True)
km.start_kernel()
print("Kernel lanzado; esperando ready", flush=True)
client = km.client()
client.start_channels()
try:
    client.wait_for_ready(timeout=15)
    print("Kernel listo", flush=True)
finally:
    client.stop_channels()
    km.shutdown_kernel(now=True)
