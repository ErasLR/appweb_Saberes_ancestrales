<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

$action = isset($_GET['action']) ? $_GET['action'] : 'listar';

if ($action === 'crear') {
    if (!isset($_SESSION['cliente_id'])) { echo json_encode(["error"=>"Inicia sesión"]); exit; }
    $id = intval($_SESSION['cliente_id']);
    $d = json_decode(file_get_contents('php://input'), true);
    $n = mysqli_real_escape_string($link, trim(isset($d['nombre']) ? $d['nombre'] : ''));
    $c = max(1, min(5, intval(isset($d['calificacion']) ? $d['calificacion'] : 5)));
    $co = mysqli_real_escape_string($link, trim(isset($d['comentario']) ? $d['comentario'] : ''));
    if (!$n || !$co) { echo json_encode(["error"=>"Faltan datos"]); exit; }
    $q = "INSERT INTO resenas (cliente_id,nombre_cliente,calificacion,comentario) VALUES ($id,'$n',$c,'$co')";
    echo mysqli_query($link, $q) ? json_encode(["success"=>true]) : json_encode(["error"=>mysqli_error($link)]);
    exit;
}

$res = mysqli_query($link, "SELECT * FROM resenas ORDER BY fecha_creacion DESC LIMIT 50");
$arr = []; while ($r = mysqli_fetch_assoc($res)) $arr[] = $r;
echo json_encode($arr);
?>