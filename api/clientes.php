<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
error_reporting(0);
require 'conexion.php';
$link = Conectarse();

$action = isset($_GET['action']) ? $_GET['action'] : '';

/* ============ REGISTRO ============ */
if ($action === 'register') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!$data || empty($data['telefono']) || empty($data['password'])) {
        echo json_encode(["error" => "Faltan datos obligatorios."]); exit;
    }

    $nombre   = trim(isset($data['nombre'])   ? $data['nombre']   : '');
    $telefono = trim(isset($data['telefono']) ? $data['telefono'] : '');
    $password = $data['password'];

    if (!preg_match('/^\d{10}$/', $telefono)) {
        echo json_encode(["error" => "El teléfono debe tener exactamente 10 dígitos."]); exit;
    }
    if (!preg_match('/^(?=(?:.*[A-Za-z]){4})(?=(?:.*\d){2})[A-Za-z0-9]{6}$/', $password)) {
        echo json_encode(["error" => "La contraseña debe tener exactamente 4 letras y 2 números (ej: Abcd12)."]); exit;
    }
    if ($nombre === '') {
        echo json_encode(["error" => "El nombre es obligatorio."]); exit;
    }

    $usandoBcrypt = function_exists('password_hash');
    $passHash = $usandoBcrypt ? password_hash($password, PASSWORD_DEFAULT) : md5($password);

    $nombre_e      = mysqli_real_escape_string($link, $nombre);
    $telefono_e    = mysqli_real_escape_string($link, $telefono);
    $passHash_e    = mysqli_real_escape_string($link, $passHash);
    $colonia       = mysqli_real_escape_string($link, isset($data['colonia'])     ? $data['colonia']     : '');
    $calle_colonia = mysqli_real_escape_string($link, isset($data['calle'])       ? $data['calle']       : '');
    $numero        = mysqli_real_escape_string($link, isset($data['numero'])      ? $data['numero']      : '');
    $interior      = mysqli_real_escape_string($link, isset($data['interior'])    ? $data['interior']    : '');
    $referencias   = mysqli_real_escape_string($link, isset($data['referencias']) ? $data['referencias'] : '');

    $check = mysqli_query($link, "SELECT id FROM clientes WHERE telefono = '$telefono_e'");
    if ($check && mysqli_num_rows($check) > 0) {
        echo json_encode(["error" => "Este teléfono ya está registrado."]); exit;
    }

    $query = "INSERT INTO clientes (nombre, telefono, password, colonia, calle_colonia, numero, interior, referencias)
              VALUES ('$nombre_e', '$telefono_e', '$passHash_e', '$colonia', '$calle_colonia', '$numero', '$interior', '$referencias')";

    if (mysqli_query($link, $query)) {
        $_SESSION['cliente_id']     = mysqli_insert_id($link);
        $_SESSION['cliente_nombre'] = $nombre;
        echo json_encode([
            "success"   => true,
            "nombre"    => $nombre,
            "seguridad" => $usandoBcrypt ? "bcrypt" : "md5-fallback"
        ]);
    } else {
        echo json_encode(["error" => "Error SQL: " . mysqli_error($link)]);
    }
    exit;
}

/* ============ LOGIN ============ */
if ($action === 'login') {
    $data = json_decode(file_get_contents('php://input'), true);
    $telefono = trim(isset($data['telefono']) ? $data['telefono'] : '');
    $password = isset($data['password']) ? $data['password'] : '';

    $telefono_e = mysqli_real_escape_string($link, $telefono);
    $res = mysqli_query($link, "SELECT id, nombre, password FROM clientes WHERE telefono = '$telefono_e'");
    $row = $res ? mysqli_fetch_assoc($res) : null;

    if ($row) {
        $loginOk = false;
        $necesitaRehash = false;

        if (function_exists('password_verify') && password_verify($password, $row['password'])) {
            $loginOk = true;
        }
        elseif (strlen($row['password']) === 32 && md5($password) === $row['password']) {
            $loginOk = true;
            $necesitaRehash = function_exists('password_hash');
        }

        if ($loginOk) {
            if ($necesitaRehash) {
                $nuevoHash = mysqli_real_escape_string($link, password_hash($password, PASSWORD_DEFAULT));
                $id = intval($row['id']);
                mysqli_query($link, "UPDATE clientes SET password = '$nuevoHash' WHERE id = $id");
            }
            $_SESSION['cliente_id']     = $row['id'];
            $_SESSION['cliente_nombre'] = $row['nombre'];
            echo json_encode(["success" => true, "nombre" => $row['nombre']]); exit;
        }
    }
    echo json_encode(["error" => "Teléfono o contraseña incorrectos."]); exit;
}

/* ============ CHECK SESSION ============ */
if ($action === 'check_session') {
    if (isset($_SESSION['cliente_id'])) {
        $id = intval($_SESSION['cliente_id']);
        $res = mysqli_query($link,
            "SELECT id, nombre, telefono, colonia, calle_colonia, numero, interior, referencias
             FROM clientes WHERE id = $id");
        $user = $res ? mysqli_fetch_assoc($res) : null;

        if ($user) {
            echo json_encode([
                "logged_in"     => true,
                "nombre"        => $user['nombre'],
                "telefono"      => $user['telefono'],
                "colonia"       => $user['colonia'],
                "calle_colonia" => $user['calle_colonia'],
                "numero"        => $user['numero'],
                "interior"      => $user['interior'],
                "referencias"   => $user['referencias']
            ]);
        } else {
            echo json_encode(["logged_in" => false]);
        }
    } else {
        echo json_encode(["logged_in" => false]);
    }
    exit;
}

/* ============ LOGOUT ============ */
if ($action === 'logout') {
    session_destroy();
    echo json_encode(["success" => true]); exit;
}
?>
