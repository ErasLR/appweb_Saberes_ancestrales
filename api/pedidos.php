<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

if (!isset($_SESSION['cliente_id'])) { echo json_encode(["error" => "Debes iniciar sesión."]); exit; }
$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) { echo json_encode(["error" => "Datos inválidos."]); exit; }

$cliente_id  = intval($_SESSION['cliente_id']);
$metodo_pago = mysqli_real_escape_string($link, isset($data['metodo_pago']) ? $data['metodo_pago'] : 'Efectivo');
$carrito     = (isset($data['carrito']) && is_array($data['carrito'])) ? $data['carrito'] : array();

if (count($carrito) === 0) { echo json_encode(["error" => "Carrito vacío."]); exit; }

$tel_entrega   = isset($data['telefono_entrega']) ? trim($data['telefono_entrega']) : '';
$dir_entrega   = isset($data['direccion_entrega']) ? trim($data['direccion_entrega']) : '';
$colonia       = isset($data['colonia_entrega']) ? trim($data['colonia_entrega']) : '';
$notas_entrega = isset($data['notas_entrega']) ? $data['notas_entrega'] : '';

if ($tel_entrega === '' || $dir_entrega === '' || $colonia === '') {
    echo json_encode(["error" => "Faltan datos de entrega."]); exit;
}

function calcularCostoEnvio($colonia) {
    $c = function_exists('mb_strtolower') ? mb_strtolower(trim($colonia), 'UTF-8') : strtolower(trim($colonia));
    if (in_array($c, array('centro','barrio del zapote','barrio de la cruz'))) return 10.00;
    if (in_array($c, array('benito juárez','benito juarez','emiliano zapata'))) return 15.00;
    return 20.00;
}
$costo_envio = calcularCostoEnvio($colonia);

$tel_entrega_e   = mysqli_real_escape_string($link, $tel_entrega);
$dir_entrega_e   = mysqli_real_escape_string($link, $dir_entrega);
$colonia_e       = mysqli_real_escape_string($link, $colonia);
$notas_entrega_e = mysqli_real_escape_string($link, $notas_entrega);

mysqli_query($link, "START TRANSACTION");

try {
    $subtotal = 0.0;
    $itemsValidados = array();
    $codigos_usados = array();

    foreach ($carrito as $item) {
        $pid  = intval(isset($item['id']) ? $item['id'] : 0);
        $cant = intval(isset($item['cantidad']) ? $item['cantidad'] : 0);
        $codigo_rec = isset($item['codigo_recompensa']) ? $item['codigo_recompensa'] : '';
        
        if ($cant <= 0) throw new Exception("Cantidad inválida.");
        
        if (!empty($codigo_rec)) {
            $cod_e = mysqli_real_escape_string($link, $codigo_rec);
            $resR = mysqli_query($link, "SELECT * FROM recompensas_reclamadas WHERE codigo='$cod_e' AND cliente_id=$cliente_id AND usado=0");
            $rec = $resR ? mysqli_fetch_assoc($resR) : null;
            if (!$rec) throw new Exception("Recompensa inválida o ya usada.");
            
            $precioReal = 0;
            $nombreFinal = $rec['nombre'] . ' (Recompensa)';
            $codigos_usados[] = $cod_e;
            $platillo_id_final = !empty($rec['platillo_id']) ? intval($rec['platillo_id']) : 0;
        } else {
            if ($pid <= 0) throw new Exception("Ítem inválido.");
            $res = mysqli_query($link, "SELECT nombre, precio FROM platillos WHERE id = $pid");
            $row = $res ? mysqli_fetch_assoc($res) : null;
            if (!$row) throw new Exception("Platillo no encontrado (id=$pid).");
            
            $precioReal = floatval($row['precio']);
            $nombreFinal = !empty($item['nombreMostrar']) ? $item['nombreMostrar'] : $row['nombre'];
            $platillo_id_final = $pid;
        }
        
        $lineSubtotal = $precioReal * $cant;
        $subtotal += $lineSubtotal;
        $nombreFinal_e = mysqli_real_escape_string($link, $nombreFinal);
        
        $itemsValidados[] = array(
            'platillo_id'     => $platillo_id_final,
            'nombre'          => $nombreFinal_e,
            'precio_unitario' => $precioReal,
            'cantidad'        => $cant,
            'subtotal'        => $lineSubtotal
        );
    }

    $total = $subtotal + $costo_envio;

    $query = "INSERT INTO pedidos
        (cliente_id, total, costo_envio, descuento, metodo_pago, telefono_entrega, direccion_entrega, colonia_entrega, notas_entrega)
        VALUES ($cliente_id, $total, $costo_envio, 0, '$metodo_pago', '$tel_entrega_e', '$dir_entrega_e', '$colonia_e', '$notas_entrega_e')";
    if (!mysqli_query($link, $query)) throw new Exception(mysqli_error($link));
    $pedido_id = mysqli_insert_id($link);

    foreach ($itemsValidados as $it) {
        $q = "INSERT INTO pedido_detalles (pedido_id, platillo_id, platillo_nombre, precio_unitario, cantidad, subtotal)
              VALUES ($pedido_id, {$it['platillo_id']}, '{$it['nombre']}', {$it['precio_unitario']}, {$it['cantidad']}, {$it['subtotal']})";
        if (!mysqli_query($link, $q)) throw new Exception(mysqli_error($link));
    }

    foreach ($codigos_usados as $cod) {
        mysqli_query($link, "UPDATE recompensas_reclamadas SET usado=1, fecha_uso=NOW() WHERE codigo='$cod'");
    }

    $puntosGanados = 0;
    foreach ($itemsValidados as $it) {
        if ($it['precio_unitario'] > 0) $puntosGanados += 10 * intval($it['cantidad']);
    }
    mysqli_query($link, "UPDATE clientes SET puntos = puntos + $puntosGanados WHERE id = $cliente_id");

    mysqli_query($link, "COMMIT");
    echo json_encode(array(
        "success"        => true,
        "pedido_id"      => $pedido_id,
        "subtotal"       => round($subtotal, 2),
        "costo_envio"    => round($costo_envio, 2),
        "descuento"      => 0,
        "total"          => round($total, 2),
        "puntos_ganados" => $puntosGanados
    ));
} catch (Exception $e) {
    mysqli_query($link, "ROLLBACK");
    echo json_encode(["error" => $e->getMessage()]);
}
?>
