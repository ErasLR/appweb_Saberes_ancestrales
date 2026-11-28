<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

if (!isset($_SESSION['cliente_id'])) {
    echo json_encode(["error" => "No autorizado"]); exit;
}

$cliente_id = intval($_SESSION['cliente_id']);
$pedido_id = isset($_GET['id']) ? intval($_GET['id']) : 0;

if ($pedido_id > 0) {
    $res = mysqli_query($link, "SELECT p.*, c.nombre as cliente_nombre 
        FROM pedidos p 
        LEFT JOIN clientes c ON p.cliente_id = c.id
        WHERE p.id = $pedido_id AND p.cliente_id = $cliente_id");
    $pedido = $res ? mysqli_fetch_assoc($res) : null;
    if (!$pedido) { echo json_encode(["error" => "Pedido no encontrado"]); exit; }
    
    $resDet = mysqli_query($link, "SELECT platillo_nombre, precio_unitario, cantidad, subtotal 
        FROM pedido_detalles WHERE pedido_id = $pedido_id");
    $detalles = array();
    if ($resDet) {
        while ($d = mysqli_fetch_assoc($resDet)) { $detalles[] = $d; }
    }
    
    $pedido['detalles'] = $detalles;
    echo json_encode($pedido, JSON_UNESCAPED_UNICODE);
    exit;
}

mysqli_query($link, "SET SESSION group_concat_max_len = 1000000");
$query = "SELECT p.id, p.total, p.costo_envio, p.descuento, p.estado, p.fecha, 
          p.telefono_entrega, p.direccion_entrega, p.colonia_entrega, p.metodo_pago, p.notas_entrega,
          GROUP_CONCAT(CONCAT(d.cantidad, 'x ', d.platillo_nombre) SEPARATOR '<br>') as items
          FROM pedidos p
          LEFT JOIN pedido_detalles d ON p.id = d.pedido_id
          WHERE p.cliente_id = $cliente_id
          GROUP BY p.id
          ORDER BY p.fecha DESC";

$resultado = mysqli_query($link, $query);
$pedidos = array();

if ($resultado) {
    while($row = mysqli_fetch_assoc($resultado)) {
        $row['items'] = $row['items'] ? $row['items'] : "Sin platillos registrados";
        $row['fecha'] = $row['fecha'] ? $row['fecha'] : "Fecha no disponible";
        $pedidos[] = $row; 
    }
    echo json_encode($pedidos, JSON_UNESCAPED_UNICODE);
} else {
    echo json_encode(["error" => "Error SQL: " . mysqli_error($link)]);
}
?>
