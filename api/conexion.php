<?php
function Conectarse() {
    $link = mysqli_connect("localhost", "root", "", "saberes_vainilla");
    if(!$link) { die(json_encode(["error" => "Error al conectar con MySQL."])); }
    mysqli_set_charset($link, "utf8mb4");
    return $link;
}
?>
