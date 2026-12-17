const mongoose=require('mongoose');const ApiError=require('../../utils/ApiError');
function id(v){if(!mongoose.isValidObjectId(v))throw new ApiError(400,'Invalid employee ID');return v;}
function operationId(v){if(typeof v!=='string'||!/^[a-zA-Z0-9._:-]{8,128}$/.test(v))throw new ApiError(400,'Invalid request ID');return v;}
function reason(v){if(typeof v!=='string'||!v.trim()||v.trim().length>500)throw new ApiError(400,'A reason of up to 500 characters is required');return v.trim();}
function action(v){if(!['approve','renew','activate','deactivate','revoke'].includes(v))throw new ApiError(400,'Invalid access action');return v;}
function version(v){if(!Number.isSafeInteger(v)||v<0)throw new ApiError(400,'A reviewed access version is required');return v;}
function fields(body,allowed){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowed.includes(k)))throw new ApiError(400,'Invalid request fields');}
module.exports={id,operationId,reason,action,version,fields};
