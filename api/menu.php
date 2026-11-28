<?php
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

$query = "SELECT * FROM platillos";
$resultado = mysqli_query($link, $query);
$platillos = array();

if($resultado) {
    while($row = mysqli_fetch_assoc($resultado)) {
        $row['opciones'] = empty($row['opciones_json']) ? [] : json_decode($row['opciones_json'], true);
        unset($row['opciones_json']);
        $platillos[] = $row;
    }
    echo json_encode($platillos, JSON_UNESCAPED_UNICODE);
} else {
    echo json_encode([]);
}
?>
