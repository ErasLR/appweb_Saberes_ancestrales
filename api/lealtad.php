<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

if (!isset($_SESSION['cliente_id'])) { echo json_encode(["error"=>"No autorizado"]); exit; }
$id = intval($_SESSION['cliente_id']);
$action = isset($_GET['action']) ? $_GET['action'] : 'stats';

/* ============ RECLAMAR RECOMPENSA ============ */
if ($action === 'reclamar') {
    $rid = intval(isset($_GET['id']) ? $_GET['id'] : 0);
    if ($rid <= 0) { echo json_encode(["error"=>"Recompensa inválida"]); exit; }
    
    $resR = mysqli_query($link, "SELECT * FROM recompensas WHERE id=$rid AND activo=1");
    $rec = $resR ? mysqli_fetch_assoc($resR) : null;
    if (!$rec) { echo json_encode(["error"=>"Recompensa no encontrada"]); exit; }
    
    $resP = mysqli_query($link, "SELECT puntos FROM clientes WHERE id=$id");
    $u = $resP ? mysqli_fetch_assoc($resP) : null;
    if (!$u) { echo json_encode(["error"=>"No encontrado"]); exit; }
    
    $puntos = intval($u['puntos']);
    $requeridos = intval($rec['puntos_requeridos']);
    
    if ($puntos < $requeridos) { echo json_encode(["error"=>"No tienes suficientes puntos"]); exit; }
    
    $codigo = strtoupper(substr(md5(uniqid($id . '_' . $rid . '_' . time(), true)), 0, 12));
    $nombre_e = mysqli_real_escape_string($link, $rec['nombre']);
    $emoji_e = mysqli_real_escape_string($link, $rec['emoji']);
    $platillo_id = !empty($rec['platillo_id']) ? intval($rec['platillo_id']) : 'NULL';
    $rec_id = intval($rec['id']);
    
    mysqli_query($link, "UPDATE clientes SET puntos = puntos - $requeridos WHERE id=$id");
    mysqli_query($link, "INSERT INTO recompensas_reclamadas (cliente_id, recompensa_id, platillo_id, nombre, emoji, codigo) VALUES ($id, $rec_id, $platillo_id, '$nombre_e', '$emoji_e', '$codigo')");
    
    echo json_encode([
        "success" => true,
        "mensaje" => "¡Reclamaste '{$rec['nombre']}'! Búscalo en 'Mis Recompensas Sin Usar' para agregarlo a tu próximo pedido.",
        "codigo" => $codigo
    ]);
    exit;
}

/* ============ STATS ============ */
$res = mysqli_query($link, "SELECT nombre, puntos, fecha_registro FROM clientes WHERE id=$id");
$u = $res ? mysqli_fetch_assoc($res) : null;
if (!$u) { echo json_encode(["error"=>"No encontrado"]); exit; }

$res2 = mysqli_query($link, "SELECT COUNT(*) as total, COALESCE(SUM(total),0) as gastado FROM pedidos WHERE cliente_id=$id");
$stats = $res2 ? mysqli_fetch_assoc($res2) : array('total'=>0,'gastado'=>0);

$dias = max(1, floor((time() - strtotime($u['fecha_registro'])) / 86400));
$puntos = intval($u['puntos']);

$nivel = 'Bronce'; $sig = 50;
if ($puntos >= 200) { $nivel='Diamante'; $sig=$puntos; }
elseif ($puntos >= 100) { $nivel='Oro'; $sig=200; }
elseif ($puntos >= 50) { $nivel='Plata'; $sig=100; }

$recompensas = array();
$resRec = mysqli_query($link, "SELECT * FROM recompensas WHERE activo=1 ORDER BY puntos_requeridos ASC");
if ($resRec) { while ($r = mysqli_fetch_assoc($resRec)) { $recompensas[] = $r; } }

$mis_recompensas = array();
$resMis = mysqli_query($link, "SELECT * FROM recompensas_reclamadas WHERE cliente_id=$id AND usado=0 ORDER BY fecha_reclamo DESC");
if ($resMis) { while ($r = mysqli_fetch_assoc($resMis)) { $mis_recompensas[] = $r; } }

echo json_encode(array(
    "success" => true,
    "nombre" => $u['nombre'],
    "puntos" => $puntos,
    "nivel" => $nivel,
    "siguiente_nivel" => $sig,
    "recompensas" => $recompensas,
    "mis_recompensas" => $mis_recompensas,
    "fecha_registro" => $u['fecha_registro'],
    "dias_registrado" => $dias,
    "total_pedidos" => intval($stats['total']),
    "total_gastado" => floatval($stats['gastado']),
    "pedidos_por_mes" => $dias>0 ? round(($stats['total']/$dias)*30,1) : 0
));
?>