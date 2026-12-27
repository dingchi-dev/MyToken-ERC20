@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
title MyToken Lab
echo.
echo    MyToken  /  ERC-20 本机实验室
echo    仅使用临时测试账户，无需私钥、钱包或真实资产。
echo.
where node.exe >nul 2>&1 || goto :needNode
where npm.cmd >nul 2>&1 || goto :needNode
node.exe -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||v[0]===22&&v[1]>=12?0:1)"
if errorlevel 1 goto :needNode
where forge.exe >nul 2>&1 || goto :needFoundry
where anvil.exe >nul 2>&1 || goto :needFoundry
if exist "node_modules\.bin\vite.cmd" goto :launch
echo 正在首次安装前端依赖，请保持联网。
call npm.cmd ci --no-fund --no-audit
if errorlevel 1 goto :installFailed

:launch
echo 正在启动本地链。部署成功后，请打开下方终端给出的完整链接。
echo 操作时请保持窗口开启。结束时按 Ctrl+C，临时实验数据会清空。
echo.
call npm.cmd run lab
if errorlevel 1 goto :launchFailed
popd
exit /b 0

:needNode
echo 请先安装 Node.js 24 或至少 22.12 版，并确认 npm 可用。安装后重新打开本文件。
goto :failed

:needFoundry
echo 未找到 Forge 或 Anvil，请安装 Foundry 并将它们加入 PATH。参见 web\README.md。
goto :failed

:installFailed
echo 安装依赖失败。请检查网络和 npm 配置，然后再次双击 start.cmd。
goto :failed

:launchFailed
echo 启动失败。请查看上面的报错，确认 Solidity 编译器可用且端口 5173 和 18545 空闲。
echo 如需重新安装依赖，请在 web 目录执行 npm ci，再重新运行本文件。
:failed
popd
pause
exit /b 1
