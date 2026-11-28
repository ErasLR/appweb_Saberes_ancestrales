<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

if (!isset($_SESSION['cliente_id'])) { echo json_encode(["error"=>"Inicia sesión"]); exit; }
$id = intval($_SESSION['cliente_id']);
$action = isset($_GET['action']) ? $_GET['action'] : 'listar';

if ($action === 'crear') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) { echo json_encode(["error"=>"Datos inválidos"]); exit; }
    $n = mysqli_real_escape_string($link, trim(isset($data['nombre']) ? $data['nombre'] : ''));
    $t = mysqli_real_escape_string($link, trim(isset($data['telefono']) ? $data['telefono'] : ''));
    $f = mysqli_real_escape_string($link, isset($data['fecha']) ? $data['fecha'] : '');
    $h = mysqli_real_escape_string($link, isset($data['hora']) ? $data['hora'] : '');
    $p = intval(isset($data['personas']) ? $data['personas'] : 2);
    $no = mysqli_real_escape_string($link, isset($data['notas']) ? $data['notas'] : '');
    if (!$n || !$t || !$f || !$h) { echo json_encode(["error"=>"Faltan datos"]); exit; }
    $q = "INSERT INTO reservaciones (cliente_id,nombre,telefono,fecha,hora,personas,notas) VALUES ($id,'$n','$t','$f','$h',$p,'$no')";
    echo mysqli_query($link, $q) 
        ? json_encode(["success"=>true]) 
        : json_encode(["error"=>mysqli_error($link)]);
    exit;
}

if ($action === 'cancelar') {
    $rid = intval(isset($_GET['id']) ? $_GET['id'] : 0);
    mysqli_query($link, "UPDATE reservaciones SET estado='Cancelada' WHERE id=$rid AND cliente_id=$id");
    echo json_encode(["success"=>true]); exit;
}

$res = mysqli_query($link, "SELECT * FROM reservaciones WHERE cliente_id=$id ORDER BY fecha DESC, hora DESC");
$arr = []; while ($r = mysqli_fetch_assoc($res)) $arr[] = $r;
echo json_encode($arr);
?>