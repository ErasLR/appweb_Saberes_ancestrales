<?php
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

$query = "SELECT id, titulo, descripcion, imagen_url, categoria FROM galeria ORDER BY id ASC";
$resultado = mysqli_query($link, $query);
$imagenes = array();

if ($resultado) {
    while ($row = mysqli_fetch_assoc($resultado)) {
        $imagenes[] = $row;
    }
    echo json_encode($imagenes, JSON_UNESCAPED_UNICODE);
} else {
    echo json_encode([]);
}
?>